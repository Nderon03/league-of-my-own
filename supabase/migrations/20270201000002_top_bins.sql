-- TOP BINS: the daily football quiz. Ten shots a day (3 easy, 4 medium, 3 hard), Premier League
-- and Champions League. Each question is on the clock (15 seconds, timed by the server): get it
-- right and it's top bins — points for the right answer, a bonus for speed, more for a run of
-- them. The answer never leaves the server until you've taken your shot.
-- The question bank is in supabase/top_bins_bank.sql (generated from scripts/top-bins/bank.ts).
--
-- Plus: an admin can settle the season categories the free feed can't (clean sheets, red cards).

set search_path = lomo, extensions, public;

create table lomo.tb_questions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]{3,60}$'),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  category text not null,
  comp text not null check (comp in ('PL', 'CL')),
  prompt text not null check (length(prompt) between 10 and 220),
  answer text not null,
  wrong text[] not null check (cardinality(wrong) = 3),
  fact text,                         -- shown after you answer
  source_url text,
  active boolean not null default true,
  last_used date
);

create table lomo.tb_days (
  day date not null,
  slot int not null check (slot between 1 and 10),
  question_id uuid not null references lomo.tb_questions (id),
  -- the order the four options are shown in: 0 is the right answer, 1–3 the wrong ones
  shown int[] not null check (cardinality(shown) = 4),
  primary key (day, slot)
);

create table lomo.tb_plays (
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  day date not null,
  slot int not null,
  shown_at timestamptz not null default now(),
  answered_at timestamptz,
  choice int check (choice between 0 and 3),   -- the position you picked (null: out of time)
  correct boolean,
  points int not null default 0,
  primary key (user_id, day, slot),
  foreign key (day, slot) references lomo.tb_days (day, slot) on delete cascade
);
create index tb_plays_day on lomo.tb_plays (day, slot);

alter table lomo.tb_questions enable row level security;
alter table lomo.tb_days enable row level security;
alter table lomo.tb_plays enable row level security;
create policy tb_plays_own on lomo.tb_plays for select to authenticated using (user_id = auth.uid());
revoke all on lomo.tb_questions, lomo.tb_days, lomo.tb_plays from anon, authenticated;
grant select on lomo.tb_plays to authenticated;
grant all on lomo.tb_questions, lomo.tb_days, lomo.tb_plays to service_role;

-- The game day runs midnight to midnight UK time.
create function lomo.tb_today_date() returns date language sql stable as $$
  select (now() at time zone 'Europe/London')::date
$$;

create function lomo.tb_clock() returns int language sql immutable as $$ select 15 $$;

-- Pick the day's ten: least recently used first, mixing categories, and a fixed shuffle of the options.
create function lomo.tb_ensure_day(p_day date) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_plan text[] := array['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard'];
  v_cats text[] := '{}';
  v_used uuid[] := '{}';
  v_q record;
  v_shown int[];
  i int;
begin
  if exists (select 1 from lomo.tb_days where day = p_day) then return; end if;
  perform pg_advisory_xact_lock(hashtext('tb:' || p_day));
  if exists (select 1 from lomo.tb_days where day = p_day) then return; end if;
  for i in 1 .. 10 loop
    select q.id, q.category into v_q
    from lomo.tb_questions q
    where q.active and q.difficulty = v_plan[i] and not (q.id = any (v_used))
    order by (q.category = any (v_cats)), q.last_used nulls first, random()
    limit 1;
    if v_q.id is null then continue; end if;
    select array_agg(x order by random()) into v_shown from unnest(array[0, 1, 2, 3]) x;
    insert into lomo.tb_days (day, slot, question_id, shown) values (p_day, i, v_q.id, v_shown);
    update lomo.tb_questions set last_used = p_day where id = v_q.id;
    v_used := v_used || v_q.id;
    v_cats := v_cats || v_q.category;
  end loop;
end $$;
revoke execute on function lomo.tb_ensure_day(date) from public, anon, authenticated;
grant execute on function lomo.tb_ensure_day(date) to service_role;

-- The four options for a day's slot, in the order they're shown.
create function lomo.tb_options(q lomo.tb_questions, shown int[]) returns text[] language sql immutable as $$
  select array_agg(case when s = 0 then q.answer else q.wrong[s] end order by o)
  from unnest(shown) with ordinality as t(s, o)
$$;

-- Points for a shot: 100 / 150 / 200 for the right answer by difficulty, up to +100 for speed
-- (all of it inside 3 seconds, none at the whistle), and +20 for each right answer in a row
-- before it today (up to +100).
create function lomo.tb_points(p_difficulty text, p_secs numeric, p_run int) returns int language sql immutable as $$
  select (case p_difficulty when 'easy' then 100 when 'medium' then 150 else 200 end)
    + greatest(0, least(100, round(100 * (lomo.tb_clock() - greatest(p_secs, 3)) / (lomo.tb_clock() - 3))))::int
    + least(100, 20 * p_run)
$$;

-- Your day so far: every slot with what you've done (and, for answered ones, the answer).
create function lomo.tb_today() returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_day date := lomo.tb_today_date(); v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform lomo.tb_ensure_day(v_day);
  return jsonb_build_object(
    'day', v_day,
    'now', now(),
    'clock', lomo.tb_clock(),
    'players', (select count(distinct user_id) from lomo.tb_plays where day = v_day),
    'shots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', d.slot, 'difficulty', q.difficulty, 'category', q.category, 'comp', q.comp,
        'state', case when p.slot is null then 'todo' when p.answered_at is null and now() < p.shown_at + make_interval(secs => lomo.tb_clock() + 2) then 'live' else 'done' end,
        'correct', p.correct, 'points', p.points,
        -- the question itself only once you've answered it (or it's on the clock)
        'prompt', case when p.slot is not null then q.prompt end,
        'options', case when p.slot is not null then to_jsonb(lomo.tb_options(q, d.shown)) end,
        'choice', p.choice,
        'answer', case when p.answered_at is not null or now() >= p.shown_at + make_interval(secs => lomo.tb_clock() + 2) then array_position(d.shown, 0) - 1 end,
        'fact', case when p.answered_at is not null or now() >= p.shown_at + make_interval(secs => lomo.tb_clock() + 2) then q.fact end,
        'ends_at', case when p.slot is not null and p.answered_at is null then p.shown_at + make_interval(secs => lomo.tb_clock()) end
      ) order by d.slot)
      from lomo.tb_days d join lomo.tb_questions q on q.id = d.question_id
      left join lomo.tb_plays p on p.day = d.day and p.slot = d.slot and p.user_id = v_uid
      where d.day = v_day), '[]')
  );
end $$;

-- Take a shot: starts the clock on the next question (in order) and shows it. Calling it again
-- for the same question gives the same clock — reloading doesn't buy time.
create function lomo.tb_kickoff(p_slot int) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_day date := lomo.tb_today_date();
  v_uid uuid := auth.uid();
  v_d lomo.tb_days;
  v_q lomo.tb_questions;
  v_p lomo.tb_plays;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  perform lomo.tb_ensure_day(v_day);
  select * into v_d from lomo.tb_days where day = v_day and slot = p_slot;
  if v_d.day is null then raise exception 'question_not_found' using errcode = 'P0002'; end if;
  -- one at a time, in order
  if exists (select 1 from lomo.tb_days d where d.day = v_day and d.slot < p_slot
             and not exists (select 1 from lomo.tb_plays p where p.user_id = v_uid and p.day = v_day and p.slot = d.slot)) then
    raise exception 'out_of_order' using errcode = '22023';
  end if;
  insert into lomo.tb_plays (user_id, day, slot) values (v_uid, v_day, p_slot) on conflict do nothing;
  select * into v_p from lomo.tb_plays where user_id = v_uid and day = v_day and slot = p_slot;
  select * into v_q from lomo.tb_questions where id = v_d.question_id;
  return jsonb_build_object(
    'slot', p_slot, 'difficulty', v_q.difficulty, 'category', v_q.category, 'comp', v_q.comp,
    'prompt', v_q.prompt, 'options', to_jsonb(lomo.tb_options(v_q, v_d.shown)),
    'ends_at', v_p.shown_at + make_interval(secs => lomo.tb_clock()),
    'now', now(),
    'answered', v_p.answered_at is not null
  );
end $$;

-- Answer the question on the clock. p_choice: 0–3 (the position shown); null = out of time.
create function lomo.tb_answer(p_slot int, p_choice int) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_day date := lomo.tb_today_date();
  v_uid uuid := auth.uid();
  v_p lomo.tb_plays;
  v_d lomo.tb_days;
  v_q lomo.tb_questions;
  v_secs numeric;
  v_late boolean;
  v_correct boolean;
  v_run int := 0;
  v_points int := 0;
  r record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_choice is not null and p_choice not between 0 and 3 then raise exception 'invalid_choice' using errcode = '22023'; end if;
  select * into v_p from lomo.tb_plays where user_id = v_uid and day = v_day and slot = p_slot for update;
  if v_p.day is null then raise exception 'not_started' using errcode = '22023'; end if;
  if v_p.answered_at is not null then raise exception 'already_answered' using errcode = '23505'; end if;
  select * into v_d from lomo.tb_days where day = v_day and slot = p_slot;
  select * into v_q from lomo.tb_questions where id = v_d.question_id;
  v_secs := extract(epoch from (now() - v_p.shown_at));
  v_late := v_secs > lomo.tb_clock() + 1.5;          -- a little grace for the network
  v_correct := not v_late and p_choice is not null and v_d.shown[p_choice + 1] = 0;
  if v_correct then
    -- right answers in a row before this one, today
    for r in select correct from lomo.tb_plays where user_id = v_uid and day = v_day and slot < p_slot order by slot desc loop
      exit when r.correct is distinct from true;
      v_run := v_run + 1;
    end loop;
    v_points := lomo.tb_points(v_q.difficulty, v_secs, v_run);
  end if;
  update lomo.tb_plays set answered_at = now(), choice = case when v_late then null else p_choice end, correct = v_correct, points = v_points
  where user_id = v_uid and day = v_day and slot = p_slot;
  return jsonb_build_object(
    'correct', v_correct, 'late', v_late, 'points', v_points, 'run', case when v_correct then v_run + 1 else 0 end,
    'answer', array_position(v_d.shown, 0) - 1, 'fact', v_q.fact, 'secs', round(v_secs, 1),
    'share', (select round(avg(case when correct then 1 else 0 end), 3) from lomo.tb_plays where day = v_day and slot = p_slot and answered_at is not null)
  );
end $$;

-- A day's table (everyone, or a group): points, right answers, and the fastest finisher breaks ties.
create function lomo.tb_leaderboard(p_day date default null, p_group uuid default null, p_days int default 1)
returns table (user_id uuid, display_name text, username extensions.citext, points bigint, correct bigint, played bigint)
language plpgsql stable security definer set search_path = lomo, extensions, public as $$
declare v_to date := coalesce(p_day, lomo.tb_today_date());
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_group is not null and not lomo.is_member(p_group) then raise exception 'not_a_member' using errcode = '42501'; end if;
  if p_days not between 1 and 400 then raise exception 'invalid_range' using errcode = '22023'; end if;
  return query
    select p.id, p.display_name, p.username, sum(t.points)::bigint, count(*) filter (where t.correct)::bigint, count(distinct t.day)::bigint
    from lomo.tb_plays t join lomo.profiles p on p.id = t.user_id
    where t.day > v_to - p_days and t.day <= v_to and t.answered_at is not null
      and (p_group is null or exists (select 1 from lomo.memberships m where m.group_id = p_group and m.user_id = t.user_id and m.left_at is null))
    group by p.id, p.display_name, p.username
    order by 4 desc, 5 desc, max(t.answered_at) asc
    limit 200;
end $$;

-- Your TOP BINS record: days played, best day, perfect days, all-time points, and your run of
-- days in a row (up to today, or yesterday if today isn't played yet).
create function lomo.tb_me() returns jsonb
language plpgsql stable security definer set search_path = lomo, extensions, public as $$
declare
  v_uid uuid := auth.uid();
  v_d date := lomo.tb_today_date();
  v_run int := 0;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if not exists (select 1 from lomo.tb_plays where user_id = v_uid and day = v_d and answered_at is not null) then v_d := v_d - 1; end if;
  while exists (select 1 from lomo.tb_plays where user_id = v_uid and day = v_d and answered_at is not null) loop
    v_run := v_run + 1;
    v_d := v_d - 1;
  end loop;
  return (
    with days as (
      select day, sum(points) as pts, count(*) filter (where correct) as right_answers
      from lomo.tb_plays where user_id = v_uid and answered_at is not null group by day
    )
    select jsonb_build_object(
      'days', (select count(*) from days),
      'points', coalesce((select sum(pts) from days), 0),
      'best', coalesce((select max(pts) from days), 0),
      'perfect', (select count(*) from days where right_answers = 10),
      'streak', v_run
    )
  );
end $$;

-- ── Admin: the season answers the feed can't give (most clean sheets, most red cards) ──────
create function lomo.admin_set_season_result(p_competition text, p_category text, p_answers int[]) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
begin
  if not lomo.is_admin() then raise exception 'admins_only' using errcode = '42501'; end if;
  if not exists (select 1 from lomo.pick_categories where competition_id = p_competition and key = p_category) then
    raise exception 'no_such_category' using errcode = 'P0002';
  end if;
  if p_answers is null or cardinality(p_answers) = 0 then
    delete from lomo.season_results where competition_id = p_competition and category = p_category;
  else
    insert into lomo.season_results (competition_id, category, answers) values (p_competition, p_category, p_answers)
    on conflict (competition_id, category) do update set answers = excluded.answers, settled_at = now();
  end if;
end $$;

-- like the rest of lomo: functions are for signed-in players only, and the helpers aren't callable at all
revoke execute on all functions in schema lomo from public, anon;
grant execute on function lomo.tb_today(), lomo.tb_kickoff(int), lomo.tb_answer(int, int), lomo.tb_leaderboard(date, uuid, int), lomo.tb_me(), lomo.admin_set_season_result(text, text, int[]) to authenticated;
revoke execute on function lomo.tb_ensure_day(date) from authenticated;
grant execute on function lomo.username_available(text) to anon;
