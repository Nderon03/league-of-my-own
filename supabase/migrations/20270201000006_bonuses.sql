-- Bonus points, on top of the 3 / 5 for a right result / exact score (which never change):
--  * Rarity: you called the right result and few others in the table did (group, or everyone).
--  * Derby: double points on a derby.
--  * Your club: double points on your club's games (you never lose points for it).
--  * Upset: the right result when the winner sat well below the loser in the table at kick-off.
--  * Half-time calls: at half-time, call who wins the second half. 2 points if right.
-- Plus bold calls: one per matchday, a pick you put your name to (the receipt is the reward).
-- Additive: new columns, tables and functions; the leaderboard gains a bonus column.

-- ── match data the bonuses need ─────────────────────────────────────────────────────────────
alter table lomo.matches
  add column if not exists ht_home int check (ht_home between 0 and 30),
  add column if not exists ht_away int check (ht_away between 0 and 30),
  -- league positions as they stood before kick-off (frozen once the match starts)
  add column if not exists home_rank int check (home_rank between 1 and 60),
  add column if not exists away_rank int check (away_rank between 1 and 60);

create table if not exists lomo.derbies (
  team_a int not null references lomo.teams (id) on delete cascade,
  team_b int not null references lomo.teams (id) on delete cascade,
  name text not null,
  primary key (team_a, team_b),
  check (team_a < team_b)
);
alter table lomo.derbies enable row level security;
grant select on lomo.derbies to authenticated;
grant all on lomo.derbies to service_role;
drop policy if exists derbies_read on lomo.derbies;
create policy derbies_read on lomo.derbies for select to authenticated using (true);

insert into lomo.derbies (team_a, team_b, name)
select least(a, b), greatest(a, b), n from (values
  (57, 73, 'North London derby'), (62, 64, 'Merseyside derby'), (65, 66, 'Manchester derby'),
  (67, 71, 'Tyne-Wear derby'), (64, 66, 'North West derby'), (66, 341, 'Roses rivalry'),
  (57, 61, 'London derby'), (61, 73, 'London derby'), (61, 63, 'West London derby'),
  (63, 402, 'West London derby'), (354, 397, 'M23 derby'), (58, 1076, 'Midlands derby'),
  (322, 341, 'Yorkshire derby'), (64, 65, 'Title rivals')
) v (a, b, n)
where exists (select 1 from lomo.teams where id = a) and exists (select 1 from lomo.teams where id = b)
on conflict do nothing;

create or replace function lomo.is_derby(a int, b int) returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select exists (select 1 from lomo.derbies where team_a = least(a, b) and team_b = greatest(a, b))
$$;

-- ── your club ───────────────────────────────────────────────────────────────────────────────
-- Your club (profiles.fav_team) counts for double points from the moment you choose it. It can
-- change at most once every 30 days: a change sooner than that shows on your card but the double
-- points stay with the club you had.
create table if not exists lomo.club_choices (
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  team_id int references lomo.teams (id) on delete set null,
  from_at timestamptz not null default now(),
  primary key (user_id, from_at)
);
alter table lomo.club_choices enable row level security;
grant select on lomo.club_choices to authenticated;
grant all on lomo.club_choices to service_role;
drop policy if exists club_choices_read on lomo.club_choices;
create policy club_choices_read on lomo.club_choices for select to authenticated using (true);

create or replace function lomo.track_club() returns trigger
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare last timestamptz;
begin
  -- clearing it (or no change) leaves the club that counts as it was
  if new.fav_team is null or new.fav_team is not distinct from (case when tg_op = 'UPDATE' then old.fav_team else null end) then return new; end if;
  select max(from_at) into last from lomo.club_choices where user_id = new.id;
  if last is null or last < now() - interval '30 days' then
    insert into lomo.club_choices (user_id, team_id, from_at) values (new.id, new.fav_team, now()) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists profiles_track_club on lomo.profiles;
create trigger profiles_track_club after insert or update of fav_team on lomo.profiles for each row execute function lomo.track_club();

-- clubs people already chose count from now
insert into lomo.club_choices (user_id, team_id, from_at)
select id, fav_team, now() from lomo.profiles p
where fav_team is not null and not exists (select 1 from lomo.club_choices c where c.user_id = p.id);

create or replace function lomo.club_at(p_user uuid, p_at timestamptz) returns int
language sql stable security definer set search_path = lomo, extensions, public as $$
  select team_id from lomo.club_choices where user_id = p_user and from_at <= p_at order by from_at desc limit 1
$$;

-- Your club for double points right now, and when it can next change.
create or replace function lomo.my_club() returns table (team_id int, since timestamptz, next_change timestamptz)
language sql stable security definer set search_path = lomo, extensions, public as $$
  select c.team_id, c.from_at, c.from_at + interval '30 days'
  from lomo.club_choices c where c.user_id = auth.uid() order by c.from_at desc limit 1
$$;

-- ── upsets ──────────────────────────────────────────────────────────────────────────────────
-- The winner sat 4+ places below the loser: +1; 8+: +2; 12+: +3. A draw between sides 8+ apart: +1.
create or replace function lomo.upset_points(h int, a int, hr int, ar int) returns int
language sql immutable as $$
  select case
    when h is null or a is null or hr is null or ar is null then 0
    when h = a then case when abs(hr - ar) >= 8 then 1 else 0 end
    else (select case when g >= 12 then 3 when g >= 8 then 2 when g >= 4 then 1 else 0 end
          from (select case when h > a then hr - ar else ar - hr end as g) x)
  end
$$;

-- Rarity: share of the table who called the same result (needs 3+ who predicted it).
create or replace function lomo.rarity_points(same bigint, total bigint) returns int
language sql immutable as $$
  select case when total < 3 then 0
              when same::numeric / total <= 0.2 then 3
              when same::numeric / total <= 0.34 then 2
              when same::numeric / total < 0.5 then 1 else 0 end
$$;

-- ── half-time calls ─────────────────────────────────────────────────────────────────────────
create table if not exists lomo.live_calls (
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  match_id int not null references lomo.matches (id) on delete cascade,
  kind text not null default 'second_half' check (kind in ('second_half')),
  call text not null check (call in ('home', 'away', 'level')),
  made_at timestamptz not null default now(),
  primary key (user_id, match_id, kind)
);
create index if not exists live_calls_match on lomo.live_calls (match_id);
alter table lomo.live_calls enable row level security;
revoke all on lomo.live_calls from anon, authenticated;
grant select on lomo.live_calls to authenticated;
grant all on lomo.live_calls to service_role;
drop policy if exists live_calls_read on lomo.live_calls;
create policy live_calls_read on lomo.live_calls for select to authenticated using (true);

-- Open at half-time only, and never past kick-off + 60 minutes (the second half can't start sooner).
create or replace function lomo.live_call_open(m lomo.matches) returns boolean
language sql stable as $$
  select m.status = 'PAUSED' and now() >= m.kickoff + interval '40 minutes' and now() < m.kickoff + interval '60 minutes'
$$;

create or replace function lomo.make_live_call(p_match int, p_call text) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare m lomo.matches;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from lomo.matches where id = p_match;
  if m.id is null then raise exception 'no_such_match' using errcode = 'P0002'; end if;
  if not lomo.live_call_open(m) then raise exception 'call_closed' using errcode = 'P0001', hint = 'Half-time calls are open during the break only.'; end if;
  if p_call not in ('home', 'away', 'level') then raise exception 'invalid_call' using errcode = '22023'; end if;
  insert into lomo.live_calls (user_id, match_id, kind, call) values (auth.uid(), p_match, 'second_half', p_call)
  on conflict (user_id, match_id, kind) do update set call = excluded.call, made_at = now();
end $$;

-- Who won the second half: 'home', 'away' or 'level' (null until there's a half-time and a final score).
create or replace function lomo.second_half(m lomo.matches) returns text
language sql immutable as $$
  select case when not lomo.match_final(m) or m.ht_home is null or m.ht_away is null then null
              when (m.home_goals - m.ht_home) > (m.away_goals - m.ht_away) then 'home'
              when (m.home_goals - m.ht_home) < (m.away_goals - m.ht_away) then 'away'
              else 'level' end
$$;

-- ── bold calls ──────────────────────────────────────────────────────────────────────────────
alter table lomo.predictions add column if not exists bold boolean not null default false;

-- One bold call per competition matchday. Before kick-off only; moving it clears the old one.
create or replace function lomo.set_bold(p_match int, p_on boolean) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare m lomo.matches;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from lomo.matches where id = p_match;
  if m.id is null then raise exception 'no_such_match' using errcode = 'P0002'; end if;
  if now() >= m.kickoff then raise exception 'locked' using errcode = 'P0001'; end if;
  if not exists (select 1 from lomo.predictions where user_id = auth.uid() and match_id = p_match) then
    raise exception 'no_prediction' using errcode = 'P0001', hint = 'Make your prediction first.';
  end if;
  if p_on then
    if exists (select 1 from lomo.predictions pr join lomo.matches o on o.id = pr.match_id
               where pr.user_id = auth.uid() and pr.bold and o.id <> p_match and o.competition_id = m.competition_id
                 and o.season = m.season and o.matchday is not distinct from m.matchday and now() >= o.kickoff) then
      raise exception 'bold_used' using errcode = 'P0001', hint = 'Your bold call for this round has already kicked off.';
    end if;
    update lomo.predictions pr set bold = false from lomo.matches o
    where o.id = pr.match_id and pr.user_id = auth.uid() and pr.bold and o.id <> p_match
      and o.competition_id = m.competition_id and o.season = m.season and o.matchday is not distinct from m.matchday;
  end if;
  update lomo.predictions set bold = p_on where user_id = auth.uid() and match_id = p_match;
end $$;

-- ── every bonus, per prediction ─────────────────────────────────────────────────────────────
-- For everyone (p_group null) or a group; a season or one matchday. Finished matches only.
create or replace function lomo.pick_bonuses(p_competition text, p_group uuid default null, p_matchday int default null)
returns table (user_id uuid, match_id int, base int, rarity int, derby int, club int, upset int, half_time int)
language plpgsql stable security definer set search_path = lomo, extensions, public as $$
declare v_season int := (select season from lomo.competitions where id = p_competition);
begin
  if p_group is not null and auth.uid() is not null and not lomo.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  return query
    with players as (
      select p.id from lomo.profiles p
      where p_group is null or exists (select 1 from lomo.memberships m where m.group_id = p_group and m.user_id = p.id and m.left_at is null)
    ),
    fm as (
      select m.* from lomo.matches m
      where m.competition_id = p_competition and m.season = v_season and lomo.match_final(m) and (p_matchday is null or m.matchday = p_matchday)
    ),
    pr as (
      select x.user_id, m.id as mid, m.home_team_id, m.away_team_id, m.kickoff, m.home_goals, m.away_goals, m.home_rank, m.away_rank,
             lomo.match_points(x.home, x.away, m.home_goals, m.away_goals) as pts, sign(x.home - x.away) as side
      from lomo.predictions x join fm m on m.id = x.match_id
      where x.user_id in (select id from players)
    ),
    split as (
      select pr.mid, pr.side, count(*) as n_side, sum(count(*)) over (partition by pr.mid) as n_all from pr group by pr.mid, pr.side
    ),
    ht as (
      select c.user_id, c.match_id as mid, case when c.call = lomo.second_half(m) then 2 else 0 end as pts
      from lomo.live_calls c join fm m on m.id = c.match_id
      where c.user_id in (select id from players) and lomo.second_half(m) is not null
    ),
    picks as (
      select pr.user_id, pr.mid, pr.pts as base,
             case when pr.pts > 0 then lomo.rarity_points(s.n_side, s.n_all::bigint) else 0 end as rarity,
             case when pr.pts > 0 and lomo.is_derby(pr.home_team_id, pr.away_team_id) then pr.pts else 0 end as derby,
             case when pr.pts > 0 and lomo.club_at(pr.user_id, pr.kickoff) in (pr.home_team_id, pr.away_team_id) then pr.pts else 0 end as club,
             case when pr.pts > 0 then lomo.upset_points(pr.home_goals, pr.away_goals, pr.home_rank, pr.away_rank) else 0 end as upset
      from pr join split s on s.mid = pr.mid and s.side = pr.side
    )
    select coalesce(p.user_id, h.user_id), coalesce(p.mid, h.mid),
           coalesce(p.base, 0), coalesce(p.rarity, 0), coalesce(p.derby, 0), coalesce(p.club, 0), coalesce(p.upset, 0), coalesce(h.pts, 0)
    from picks p full join ht h on h.user_id = p.user_id and h.mid = p.mid;
end $$;

-- The leaderboard, now with bonus points (included in points).
-- citext lives in extensions locally and in public in the shared project
set search_path = lomo, extensions, public;
drop function if exists lomo.leaderboard(text, uuid, int);
create function lomo.leaderboard(p_competition text, p_group uuid default null, p_matchday int default null)
returns table (user_id uuid, display_name text, username citext, points bigint, match_points bigint, season_points bigint,
               exact bigint, results bigint, predicted bigint, bonus_points bigint)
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
    ),
    bp as (
      select b.user_id, sum(b.rarity + b.derby + b.club + b.upset + b.half_time) as pts
      from lomo.pick_bonuses(p_competition, p_group, p_matchday) b group by b.user_id
    )
    select p.id, p.display_name, p.username,
           coalesce(mp.pts, 0) + coalesce(sp.pts, 0) + coalesce(bp.pts, 0), coalesce(mp.pts, 0), coalesce(sp.pts, 0),
           coalesce(mp.exact, 0), coalesce(mp.results, 0), coalesce(mp.predicted, 0), coalesce(bp.pts, 0)::bigint
    from lomo.profiles p
    left join mp on mp.user_id = p.id
    left join sp on sp.user_id = p.id
    left join bp on bp.user_id = p.id
    where (mp.user_id is not null or sp.user_id is not null or bp.user_id is not null)
       or (p_group is not null and p.id in (select id from players))
    order by 4 desc, 7 desc, 8 desc, p.display_name;
end $$;

-- Autopilot: league positions before kick-off ({"team id": position}); started matches keep theirs.
create or replace function lomo.set_team_ranks(p_competition text, p_ranks jsonb) returns int
language sql security definer set search_path = lomo, extensions, public as $$
  with u as (
    update lomo.matches m set home_rank = (p_ranks ->> m.home_team_id::text)::int, away_rank = (p_ranks ->> m.away_team_id::text)::int
    where m.competition_id = p_competition and m.kickoff > now() and m.status in ('SCHEDULED', 'TIMED', 'POSTPONED')
      and (m.home_rank is distinct from (p_ranks ->> m.home_team_id::text)::int or m.away_rank is distinct from (p_ranks ->> m.away_team_id::text)::int)
    returning 1
  ) select count(*)::int from u
$$;

revoke execute on function lomo.set_team_ranks(text, jsonb), lomo.track_club(), lomo.club_at(uuid, timestamptz) from public, anon, authenticated;
grant execute on function lomo.set_team_ranks(text, jsonb) to service_role;
revoke execute on function lomo.make_live_call(int, text), lomo.set_bold(int, boolean), lomo.my_club(), lomo.pick_bonuses(text, uuid, int), lomo.leaderboard(text, uuid, int) from public, anon;
grant execute on function lomo.make_live_call(int, text), lomo.set_bold(int, boolean), lomo.my_club(), lomo.pick_bonuses(text, uuid, int), lomo.leaderboard(text, uuid, int),
  lomo.is_derby(int, int), lomo.upset_points(int, int, int, int), lomo.rarity_points(bigint, bigint), lomo.second_half(lomo.matches), lomo.live_call_open(lomo.matches)
  to authenticated, service_role;
