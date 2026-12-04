-- LEAGUE OF MY OWN lives in its own schema, `lomo`, inside the project it shares with BOOKED IT and
-- GRAND PIX (same accounts, nothing in their schemas is touched).
--
-- Principles (same as the other two):
--  * Predictions go through submit_prediction(), which locks each match at kick-off on the server clock.
--  * Other people's predictions are hidden until the match kicks off; season picks until they lock.
--  * Points are never stored by hand: they're worked out from the result (match_points()).
--  * Fixtures and results come from football-data.org via the Autopilot (service role only).
create schema if not exists lomo;
set search_path = lomo, extensions, public;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- ── Profiles (one per account, whichever app it signed up in) ───────────────────────────────
create table lomo.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'New manager' check (char_length(display_name) between 1 and 30),
  username citext not null unique check (username ~ '^[a-zA-Z0-9_]{3,20}$'),
  name_set boolean not null default false,
  is_admin boolean not null default false,
  push_token text,
  -- the player card
  showcase text[] not null default '{}' check (cardinality(showcase) <= 3 and array_to_string(showcase, ',') ~ '^[a-z_,]*$'),
  kit text check (kit is null or kit ~ '^[a-z_]{2,20}$'),            -- colours
  crest text check (crest is null or crest ~ '^[a-z_]{2,20}$'),      -- the design on the art
  shirt_number smallint check (shirt_number is null or shirt_number between 1 and 99),
  tagline text check (tagline is null or char_length(tagline) <= 40),
  fav_team int,
  card_art text check (card_art is null or card_art ~ '^[a-z_]{2,20}$'),
  card_pattern text check (card_pattern is null or card_pattern ~ '^[a-z_]{2,20}$'),
  card_effect text check (card_effect is null or card_effect ~ '^[a-z_]{2,20}$'),
  card_title text check (card_title is null or card_title ~ '^[a-z_]{2,30}$'),
  created_at timestamptz not null default now()
);

create function lomo.create_profile(p_id uuid, p_email text, p_meta jsonb) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_name text := nullif(trim(coalesce(p_meta->>'display_name', p_meta->>'full_name', p_meta->>'name', '')), '');
  v_wanted text := lower(regexp_replace(coalesce(p_meta->>'username', ''), '[^a-zA-Z0-9_]', '', 'g'));
  v_base text;
  v_username text;
  v_try int := 0;
begin
  if exists (select 1 from lomo.profiles where id = p_id) then return; end if;
  v_base := left(coalesce(nullif(v_wanted, ''), lower(regexp_replace(coalesce(v_name, split_part(coalesce(p_email, ''), '@', 1), 'manager'), '[^a-zA-Z0-9_]', '', 'g'))), 15);
  if char_length(v_base) < 3 then v_base := 'manager'; end if;
  v_username := case when char_length(v_wanted) between 3 and 20 then v_wanted else v_base end;
  while exists (select 1 from lomo.profiles where username = v_username) loop
    v_try := v_try + 1;
    v_username := v_base || lpad(floor(random() * 10000)::int::text, 4, '0');
    if v_try > 20 then v_username := 'm' || left(replace(p_id::text, '-', ''), 19); exit; end if;
  end loop;
  insert into lomo.profiles (id, display_name, username, name_set)
  values (p_id, left(coalesce(v_name, nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'New manager'), 30), v_username, v_name is not null)
  on conflict do nothing;
end $$;

create function lomo.handle_new_user() returns trigger
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  perform lomo.create_profile(new.id, new.email, coalesce(new.raw_user_meta_data, '{}'::jsonb));
  return new;
end $$;
create trigger lomo_on_auth_user_created after insert on auth.users
  for each row execute function lomo.handle_new_user();

-- every account that already exists (BOOKED IT and GRAND PIX players) gets a profile now
select lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u;

-- safety net: the app calls this if a signed-in account somehow has no profile yet
create function lomo.ensure_profile() returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
end $$;

create function lomo.is_admin() returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select coalesce((select is_admin from lomo.profiles where id = auth.uid()), false)
$$;

create function lomo.username_available(p_username text) returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select p_username ~ '^[a-zA-Z0-9_]{3,20}$' and not exists (select 1 from lomo.profiles where username = p_username::citext)
$$;

-- ── Competitions, teams, players ────────────────────────────────────────────────────────────
-- ids are football-data.org's own ('PL', 'CL'; team and player numbers)
create table lomo.competitions (
  id text primary key check (id in ('PL', 'CL')),
  name text not null,
  season int not null check (season between 2020 and 2100),   -- the year it starts: 2026 = 2026/27
  starts_on date not null,
  ends_on date not null,
  picks_lock_at timestamptz not null,                          -- season predictions lock
  current_matchday int,
  season_settled_at timestamptz
);

create table lomo.teams (
  id int primary key,
  name text not null,
  short_name text not null,
  tla text,
  primary_color text not null default '#3D195B' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text not null default '#FFFFFF' check (secondary_color ~ '^#[0-9A-Fa-f]{6}$')
);

create table lomo.team_competitions (
  team_id int not null references lomo.teams (id) on delete cascade,
  competition_id text not null references lomo.competitions (id) on delete cascade,
  primary key (team_id, competition_id)
);

create table lomo.players (
  id int primary key,
  name text not null,
  team_id int references lomo.teams (id) on delete set null,
  position text,            -- 'Goalkeeper', 'Defence', 'Midfield', 'Offence'
  nationality text
);
create index players_team_idx on lomo.players (team_id);

-- ── Matches ─────────────────────────────────────────────────────────────────────────────────
create table lomo.matches (
  id int primary key,
  competition_id text not null references lomo.competitions (id) on delete cascade,
  season int not null,
  matchday int,
  stage text not null default 'REGULAR_SEASON',   -- LEAGUE_STAGE, PLAYOFFS, LAST_16, QUARTER_FINALS…
  kickoff timestamptz not null,
  status text not null default 'TIMED',           -- SCHEDULED, TIMED, IN_PLAY, PAUSED, FINISHED, POSTPONED…
  home_team_id int references lomo.teams (id),
  away_team_id int references lomo.teams (id),
  -- the score after 90 minutes (+ stoppage): extra time and penalties never count
  home_goals int check (home_goals between 0 and 30),
  away_goals int check (away_goals between 0 and 30),
  updated_at timestamptz not null default now()
);
create index matches_comp_idx on lomo.matches (competition_id, season, matchday);
create index matches_kickoff_idx on lomo.matches (kickoff);

-- A match counts once it's finished and has a score.
create function lomo.match_final(m lomo.matches) returns boolean language sql immutable as $$
  select m.status = 'FINISHED' and m.home_goals is not null and m.away_goals is not null
$$;

-- 3 for the right result (home win, draw, away win); 5 for the exact score.
create function lomo.match_points(ph int, pa int, h int, a int) returns int language sql immutable as $$
  select case
    when h is null or a is null or ph is null or pa is null then 0
    when ph = h and pa = a then 5
    when sign(ph - pa) = sign(h - a) then 3
    else 0 end
$$;

-- ── Predictions ─────────────────────────────────────────────────────────────────────────────
create table lomo.predictions (
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  match_id int not null references lomo.matches (id) on delete cascade,
  home int not null check (home between 0 and 20),
  away int not null check (away between 0 and 20),
  predicted_at timestamptz not null default now(),
  primary key (user_id, match_id)
);
create index predictions_match_idx on lomo.predictions (match_id);

create function lomo.submit_prediction(p_match int, p_home int, p_away int) returns lomo.predictions
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare m lomo.matches; r lomo.predictions;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from lomo.matches where id = p_match;
  if m.id is null then raise exception 'no_such_match' using errcode = 'P0002'; end if;
  if now() >= m.kickoff or m.status not in ('SCHEDULED', 'TIMED', 'POSTPONED') then
    raise exception 'locked' using errcode = 'P0001', hint = 'This match has kicked off.';
  end if;
  if m.home_team_id is null or m.away_team_id is null then raise exception 'teams_unknown' using errcode = 'P0001'; end if;
  if p_home is null or p_away is null or p_home not between 0 and 20 or p_away not between 0 and 20 then
    raise exception 'invalid_score' using errcode = '22023';
  end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
  insert into lomo.predictions (user_id, match_id, home, away) values (auth.uid(), p_match, p_home, p_away)
  on conflict (user_id, match_id) do update set home = excluded.home, away = excluded.away, predicted_at = now()
  returning * into r;
  return r;
end $$;

create function lomo.clear_prediction(p_match int) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if exists (select 1 from lomo.matches where id = p_match and now() >= kickoff) then
    raise exception 'locked' using errcode = 'P0001';
  end if;
  delete from lomo.predictions where user_id = auth.uid() and match_id = p_match;
end $$;

-- ── Season predictions ─────────────────────────────────────────────────────────────────────
create table lomo.pick_categories (
  competition_id text not null references lomo.competitions (id) on delete cascade,
  key text not null check (key ~ '^[a-z_]{2,30}$'),
  label text not null,
  kind text not null check (kind in ('team', 'player', 'keeper')),
  slots int not null default 1 check (slots between 1 and 4),
  points int not null check (points between 1 and 50),       -- for each right answer
  sort int not null default 0,
  primary key (competition_id, key)
);

create table lomo.season_picks (
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  competition_id text not null,
  category text not null,
  slot int not null default 1 check (slot between 1 and 4),
  choice int not null,                                          -- a team or player id
  picked_at timestamptz not null default now(),
  primary key (user_id, competition_id, category, slot),
  unique (user_id, competition_id, category, choice),           -- the same team can't fill two top-4 places
  foreign key (competition_id, category) references lomo.pick_categories (competition_id, key) on delete cascade
);

-- the right answers, once known (ties: everyone tied counts)
create table lomo.season_results (
  competition_id text not null,
  category text not null,
  answers int[] not null,
  settled_at timestamptz not null default now(),
  primary key (competition_id, category),
  foreign key (competition_id, category) references lomo.pick_categories (competition_id, key) on delete cascade
);

create function lomo.submit_season_pick(p_competition text, p_category text, p_slot int, p_choice int) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare c lomo.competitions; cat lomo.pick_categories;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into c from lomo.competitions where id = p_competition;
  if c.id is null then raise exception 'no_such_competition' using errcode = 'P0002'; end if;
  if now() >= c.picks_lock_at then raise exception 'locked' using errcode = 'P0001', hint = 'Season predictions have locked.'; end if;
  select * into cat from lomo.pick_categories where competition_id = p_competition and key = p_category;
  if cat.key is null then raise exception 'no_such_category' using errcode = 'P0002'; end if;
  if p_slot not between 1 and cat.slots then raise exception 'invalid_slot' using errcode = '22023'; end if;
  if cat.kind = 'team' and not exists (select 1 from lomo.team_competitions where team_id = p_choice and competition_id = p_competition) then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  if cat.kind in ('player', 'keeper') and not exists (
    select 1 from lomo.players p join lomo.team_competitions t on t.team_id = p.team_id and t.competition_id = p_competition
    where p.id = p_choice and (cat.kind = 'player' or p.position = 'Goalkeeper')
  ) then raise exception 'invalid_choice' using errcode = '22023'; end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
  -- choosing a team that's already in another slot moves it here
  delete from lomo.season_picks where user_id = auth.uid() and competition_id = p_competition and category = p_category and choice = p_choice and slot <> p_slot;
  insert into lomo.season_picks (user_id, competition_id, category, slot, choice) values (auth.uid(), p_competition, p_category, p_slot, p_choice)
  on conflict (user_id, competition_id, category, slot) do update set choice = excluded.choice, picked_at = now();
end $$;

create function lomo.clear_season_pick(p_competition text, p_category text, p_slot int) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if exists (select 1 from lomo.competitions where id = p_competition and now() >= picks_lock_at) then
    raise exception 'locked' using errcode = 'P0001';
  end if;
  delete from lomo.season_picks where user_id = auth.uid() and competition_id = p_competition and category = p_category and slot = p_slot;
end $$;

-- ── Groups ──────────────────────────────────────────────────────────────────────────────────
create table lomo.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  created_by uuid not null references lomo.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table lomo.memberships (
  group_id uuid not null references lomo.groups (id) on delete cascade,
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (group_id, user_id)
);
create index memberships_user_idx on lomo.memberships (user_id);

create function lomo.is_member(g uuid) returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select exists (select 1 from lomo.memberships where group_id = g and user_id = auth.uid() and left_at is null)
$$;

create function lomo.is_host(g uuid) returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select exists (select 1 from lomo.memberships where group_id = g and user_id = auth.uid() and role = 'owner' and left_at is null)
$$;

create function lomo.gen_invite_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6)
$$;

create function lomo.create_group(p_name text) returns lomo.groups
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare g lomo.groups; v_code text;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'invalid_name' using errcode = '22023'; end if;
  if (select count(*) from lomo.memberships where user_id = auth.uid() and left_at is null) >= 20 then
    raise exception 'too_many_groups' using errcode = 'P0001';
  end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
  loop
    v_code := lomo.gen_invite_code();
    exit when not exists (select 1 from lomo.groups where invite_code = v_code);
  end loop;
  insert into lomo.groups (name, invite_code, created_by) values (trim(p_name), v_code, auth.uid()) returning * into g;
  insert into lomo.memberships (group_id, user_id, role) values (g.id, auth.uid(), 'owner');
  return g;
end $$;

create function lomo.join_group(p_code text) returns lomo.groups
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare g lomo.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into g from lomo.groups where invite_code = upper(trim(p_code));
  if g.id is null then raise exception 'invalid_code' using errcode = 'P0002', hint = 'That invite code does not exist.'; end if;
  if (select count(*) from lomo.memberships where group_id = g.id and left_at is null) >= 100 then
    raise exception 'group_full' using errcode = 'P0001';
  end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = auth.uid();
  insert into lomo.memberships (group_id, user_id) values (g.id, auth.uid())
  on conflict (group_id, user_id) do update
    set joined_at = case when lomo.memberships.left_at is null then lomo.memberships.joined_at else now() end,
        left_at = null;
  return g;
end $$;

create function lomo.group_preview(p_code text) returns table (name text, members bigint)
language sql stable security definer set search_path = lomo, extensions, public as $$
  select g.name, (select count(*) from lomo.memberships m where m.group_id = g.id and m.left_at is null)
  from lomo.groups g where g.invite_code = upper(trim(p_code))
$$;

create function lomo.leave_group(p_group uuid) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_next uuid;
begin
  if lomo.is_host(p_group) then
    select user_id into v_next from lomo.memberships
      where group_id = p_group and user_id <> auth.uid() and left_at is null order by joined_at limit 1;
    if v_next is not null then
      update lomo.memberships set role = 'owner' where group_id = p_group and user_id = v_next;
    end if;
    update lomo.memberships set role = 'member' where group_id = p_group and user_id = auth.uid();
  end if;
  update lomo.memberships set left_at = now() where group_id = p_group and user_id = auth.uid() and left_at is null;
end $$;

create function lomo.rename_group(p_group uuid, p_name text) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if not lomo.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'invalid_name' using errcode = '22023'; end if;
  update lomo.groups set name = trim(p_name) where id = p_group;
end $$;

create function lomo.remove_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if not lomo.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_remove_self' using errcode = '22023'; end if;
  update lomo.memberships set left_at = now() where group_id = p_group and user_id = p_user and left_at is null;
end $$;

create function lomo.reset_invite_code(p_group uuid) returns text
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_code text;
begin
  if not lomo.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  loop
    v_code := lomo.gen_invite_code();
    exit when not exists (select 1 from lomo.groups where invite_code = v_code);
  end loop;
  update lomo.groups set invite_code = v_code where id = p_group;
  return v_code;
end $$;

create function lomo.make_host(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if not lomo.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  if not exists (select 1 from lomo.memberships where group_id = p_group and user_id = p_user and left_at is null) then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;
  update lomo.memberships set role = 'member' where group_id = p_group and user_id = auth.uid();
  update lomo.memberships set role = 'owner' where group_id = p_group and user_id = p_user;
end $$;

create function lomo.delete_group(p_group uuid) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if not lomo.is_host(p_group) then raise exception 'host_only' using errcode = '42501'; end if;
  delete from lomo.groups where id = p_group;
end $$;

-- ── Friends ─────────────────────────────────────────────────────────────────────────────────
create table lomo.friendships (
  user_a uuid not null references lomo.profiles (id) on delete cascade,
  user_b uuid not null references lomo.profiles (id) on delete cascade,
  requested_by uuid not null references lomo.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (user_a, user_b),
  check (user_a < user_b),
  check (requested_by = user_a or requested_by = user_b)
);
create index friendships_b_idx on lomo.friendships (user_b);

create function lomo.friend_request(p_user uuid) returns text
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_me uuid := auth.uid();
  v_a uuid := least(v_me, p_user);
  v_b uuid := greatest(v_me, p_user);
  f lomo.friendships;
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_user is null or p_user = v_me or not exists (select 1 from lomo.profiles where id = p_user) then
    raise exception 'invalid_user' using errcode = '22023';
  end if;
  perform lomo.create_profile(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb)) from auth.users u where u.id = v_me;
  select * into f from lomo.friendships where user_a = v_a and user_b = v_b;
  if f.user_a is not null then
    if f.status = 'accepted' then return 'friends'; end if;
    if f.requested_by = v_me then return 'requested'; end if;
    update lomo.friendships set status = 'accepted', accepted_at = now() where user_a = v_a and user_b = v_b;
    return 'friends';
  end if;
  if (select count(*) from lomo.friendships where requested_by = v_me and status = 'pending') >= 50 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  insert into lomo.friendships (user_a, user_b, requested_by) values (v_a, v_b, v_me);
  return 'requested';
end $$;

create function lomo.friend_respond(p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_accept then
    update lomo.friendships set status = 'accepted', accepted_at = now()
    where user_a = least(v_me, p_user) and user_b = greatest(v_me, p_user) and status = 'pending' and requested_by = p_user;
  else
    delete from lomo.friendships
    where user_a = least(v_me, p_user) and user_b = greatest(v_me, p_user) and status = 'pending' and requested_by = p_user;
  end if;
end $$;

create function lomo.friend_remove(p_user uuid) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  delete from lomo.friendships where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user);
end $$;

-- ── Leaderboards ────────────────────────────────────────────────────────────────────────────
-- Everyone (p_group null) or a group; a whole season, or one matchday. Points are worked out from
-- the results every time, so a corrected score fixes the tables by itself.
create function lomo.leaderboard(p_competition text, p_group uuid default null, p_matchday int default null)
returns table (user_id uuid, display_name text, username citext, points bigint, match_points bigint, season_points bigint,
               exact bigint, results bigint, predicted bigint)
language plpgsql stable security definer set search_path = lomo, extensions, public as $$
declare v_season int := (select season from lomo.competitions where id = p_competition);
begin
  if p_group is not null and not lomo.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    with players as (
      select p.id from lomo.profiles p
      where p_group is null or exists (select 1 from lomo.memberships m where m.group_id = p_group and m.user_id = p.id and m.left_at is null)
    ),
    mp as (
      select pr.user_id,
             sum(lomo.match_points(pr.home, pr.away, m.home_goals, m.away_goals)) filter (where lomo.match_final(m)) as pts,
             count(*) filter (where lomo.match_final(m) and pr.home = m.home_goals and pr.away = m.away_goals) as exact,
             count(*) filter (where lomo.match_final(m) and lomo.match_points(pr.home, pr.away, m.home_goals, m.away_goals) > 0) as results,
             count(*) filter (where lomo.match_final(m)) as predicted
      from lomo.predictions pr join lomo.matches m on m.id = pr.match_id
      where m.competition_id = p_competition and m.season = v_season and (p_matchday is null or m.matchday = p_matchday)
        and pr.user_id in (select id from players)
      group by pr.user_id
    ),
    sp as (
      select s.user_id, sum(c.points) as pts
      from lomo.season_picks s
      join lomo.season_results r on r.competition_id = s.competition_id and r.category = s.category
      join lomo.pick_categories c on c.competition_id = s.competition_id and c.key = s.category
      where s.competition_id = p_competition and p_matchday is null and s.choice = any (r.answers)
        and s.user_id in (select id from players)
      group by s.user_id
    )
    select p.id, p.display_name, p.username,
           coalesce(mp.pts, 0) + coalesce(sp.pts, 0), coalesce(mp.pts, 0), coalesce(sp.pts, 0),
           coalesce(mp.exact, 0), coalesce(mp.results, 0), coalesce(mp.predicted, 0)
    from lomo.profiles p
    left join mp on mp.user_id = p.id
    left join sp on sp.user_id = p.id
    where (mp.user_id is not null or sp.user_id is not null)
       or (p_group is not null and p.id in (select id from players))
    order by 4 desc, 7 desc, 8 desc, p.display_name;
end $$;

-- How everyone predicted a match (only once it has kicked off): home wins / draws / away wins.
create function lomo.prediction_split(p_match int) returns table (home_wins bigint, draws bigint, away_wins bigint, total bigint)
language sql stable security definer set search_path = lomo, extensions, public as $$
  select count(*) filter (where pr.home > pr.away), count(*) filter (where pr.home = pr.away),
         count(*) filter (where pr.home < pr.away), count(*)
  from lomo.predictions pr join lomo.matches m on m.id = pr.match_id
  where pr.match_id = p_match and now() >= m.kickoff
$$;

-- ── Autopilot bookkeeping (service role only) ───────────────────────────────────────────────
create table lomo.autopilot_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  ok boolean not null,
  log text[] not null default '{}'
);
create index autopilot_runs_ran_at on lomo.autopilot_runs (ran_at desc);

create table lomo.notification_log (
  key text primary key,
  sent_at timestamptz not null default now()
);

create table lomo.history_cache (
  path text primary key,
  body jsonb not null,
  fetched_at timestamptz not null default now()
);

-- ── Row Level Security ──────────────────────────────────────────────────────────────────────
alter table lomo.profiles enable row level security;
alter table lomo.competitions enable row level security;
alter table lomo.teams enable row level security;
alter table lomo.team_competitions enable row level security;
alter table lomo.players enable row level security;
alter table lomo.matches enable row level security;
alter table lomo.predictions enable row level security;
alter table lomo.pick_categories enable row level security;
alter table lomo.season_picks enable row level security;
alter table lomo.season_results enable row level security;
alter table lomo.groups enable row level security;
alter table lomo.memberships enable row level security;
alter table lomo.friendships enable row level security;
alter table lomo.autopilot_runs enable row level security;
alter table lomo.notification_log enable row level security;
alter table lomo.history_cache enable row level security;

create policy profiles_read on lomo.profiles for select to authenticated using (true);
create policy profiles_update_own on lomo.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy competitions_read on lomo.competitions for select to authenticated using (true);
create policy teams_read on lomo.teams for select to authenticated using (true);
create policy team_comps_read on lomo.team_competitions for select to authenticated using (true);
create policy players_read on lomo.players for select to authenticated using (true);
create policy matches_read on lomo.matches for select to authenticated using (true);
create policy categories_read on lomo.pick_categories for select to authenticated using (true);
create policy results_read on lomo.season_results for select to authenticated using (true);
-- yours any time; everyone else's once the match has kicked off
create policy predictions_read on lomo.predictions for select to authenticated using (
  user_id = auth.uid() or exists (select 1 from lomo.matches m where m.id = match_id and now() >= m.kickoff)
);
-- yours any time; everyone else's once season predictions have locked
create policy season_picks_read on lomo.season_picks for select to authenticated using (
  user_id = auth.uid() or exists (select 1 from lomo.competitions c where c.id = competition_id and now() >= c.picks_lock_at)
);
create policy groups_read on lomo.groups for select to authenticated using (lomo.is_member(id) or lomo.is_admin());
create policy memberships_read on lomo.memberships for select to authenticated using (lomo.is_member(group_id) or user_id = auth.uid());
create policy friendships_own on lomo.friendships for select to authenticated using (auth.uid() in (user_a, user_b));
create policy runs_admin_read on lomo.autopilot_runs for select to authenticated using (lomo.is_admin());

-- ── Grants ──────────────────────────────────────────────────────────────────────────────────
grant usage on schema lomo to anon, authenticated, service_role;
grant all on all tables in schema lomo to service_role;
grant all on all sequences in schema lomo to service_role;
grant execute on all functions in schema lomo to service_role;

grant select on all tables in schema lomo to authenticated;
revoke all on lomo.notification_log, lomo.history_cache from authenticated;
-- profiles: everyone's card, never anyone's push token
revoke select on lomo.profiles from authenticated;
grant select (id, display_name, username, name_set, is_admin, created_at, showcase, kit, crest, shirt_number, tagline,
              fav_team, card_art, card_pattern, card_effect, card_title) on lomo.profiles to authenticated;
grant update (display_name, username, name_set, push_token, showcase, kit, crest, shirt_number, tagline, fav_team,
              card_art, card_pattern, card_effect, card_title) on lomo.profiles to authenticated;
revoke all on all tables in schema lomo from anon;

revoke execute on all functions in schema lomo from public, anon, authenticated;
grant execute on function
  lomo.ensure_profile(), lomo.is_admin(), lomo.is_member(uuid), lomo.is_host(uuid),
  lomo.match_final(lomo.matches), lomo.match_points(int, int, int, int),
  lomo.submit_prediction(int, int, int), lomo.clear_prediction(int),
  lomo.submit_season_pick(text, text, int, int), lomo.clear_season_pick(text, text, int),
  lomo.create_group(text), lomo.join_group(text), lomo.group_preview(text), lomo.leave_group(uuid),
  lomo.rename_group(uuid, text), lomo.remove_member(uuid, uuid), lomo.reset_invite_code(uuid),
  lomo.make_host(uuid, uuid), lomo.delete_group(uuid),
  lomo.friend_request(uuid), lomo.friend_respond(uuid, boolean), lomo.friend_remove(uuid),
  lomo.leaderboard(text, uuid, int), lomo.prediction_split(int)
  to authenticated;
grant execute on function lomo.username_available(text) to anon, authenticated;

alter default privileges in schema lomo grant all on tables to service_role;
alter default privileges in schema lomo grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema lomo grant execute on functions to service_role;

-- ── This season ─────────────────────────────────────────────────────────────────────────────
-- Season predictions lock at the first kick-off on New Year's Day 2027 (the Autopilot moves this
-- to that match's exact kick-off once the fixture is loaded).
insert into lomo.competitions (id, name, season, starts_on, ends_on, picks_lock_at) values
  ('PL', 'Premier League', 2026, '2026-08-21', '2027-05-30', '2027-01-01 12:30:00+00'),
  ('CL', 'Champions League', 2026, '2026-09-08', '2027-06-05', '2027-01-01 12:30:00+00');

insert into lomo.pick_categories (competition_id, key, label, kind, slots, points, sort) values
  ('PL', 'champion', 'Champions', 'team', 1, 15, 1),
  ('PL', 'top_four', 'Top four', 'team', 4, 5, 2),
  ('PL', 'relegated', 'Relegated', 'team', 3, 6, 3),
  ('PL', 'top_scorer', 'Top scorer', 'player', 1, 12, 4),
  ('PL', 'top_assists', 'Most assists', 'player', 1, 10, 5),
  ('PL', 'golden_glove', 'Most clean sheets', 'keeper', 1, 10, 6),
  ('PL', 'most_reds', 'Most red cards', 'team', 1, 8, 7),
  ('CL', 'champion', 'Winners', 'team', 1, 15, 1),
  ('CL', 'finalists', 'Finalists', 'team', 2, 6, 2),
  ('CL', 'top_scorer', 'Top scorer', 'player', 1, 12, 3),
  ('CL', 'top_assists', 'Most assists', 'player', 1, 10, 4);
