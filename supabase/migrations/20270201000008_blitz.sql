-- BLITZ: head to head with a friend. Quickfire: the same run of Top Bins questions for both of
-- you, 60 seconds, type each answer (or skip), one point for each right one. Start one, play
-- your turn, send the link; your friend plays the same run whenever they like (or at the same
-- time) and you both see the result. Everything is checked and timed on the server; an answer
-- only comes out once you've had your go at that question.
set search_path = lomo, extensions, public;

create table lomo.blitz_games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  questions uuid[] not null check (cardinality(questions) between 1 and 60), -- the run, in order
  created_by uuid not null references lomo.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  rematch_of uuid references lomo.blitz_games (id) on delete set null
);
create table lomo.blitz_players (
  game_id uuid not null references lomo.blitz_games (id) on delete cascade,
  user_id uuid not null references lomo.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  primary key (game_id, user_id)
);
create table lomo.blitz_guesses (
  game_id uuid not null,
  user_id uuid not null,
  n int not null check (n >= 1),  -- which question in the run
  raw text not null,              -- what they typed ('' = skipped)
  correct boolean not null,
  at timestamptz not null default now(),
  primary key (game_id, user_id, n),
  foreign key (game_id, user_id) references lomo.blitz_players (game_id, user_id) on delete cascade
);
create index blitz_players_user on lomo.blitz_players (user_id);

alter table lomo.blitz_games enable row level security;
alter table lomo.blitz_players enable row level security;
alter table lomo.blitz_guesses enable row level security;
revoke all on lomo.blitz_games, lomo.blitz_players, lomo.blitz_guesses from anon, authenticated;
grant all on lomo.blitz_games, lomo.blitz_players, lomo.blitz_guesses to service_role;

-- Typed answers are matched kindly: no capitals, accents, punctuation, "FC" or "the".
create function lomo.bz_norm(p text) returns text language sql immutable as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(
    translate(replace(replace(replace(replace(lower(coalesce(p, '')), 'æ', 'ae'), 'ß', 'ss'), '&', ' and '), 'œ', 'oe'),
      'áàâäãåāçćčéèêëēęíìîïīñńóòôöõøōúùûüūýÿžźżšśłđ–—’‘', 'aaaaaaaccceeeeeeiiiiinnooooooouuuuuyyzzzssld--'''''),
    '[^a-z0-9]+', ' ', 'g'),
    '(^| )(the|fc|afc|cf)( |$)', ' ', 'g'),
    ' +', ' ', 'g'))
$$;

-- Nicknames people actually type.
create function lomo.bz_alias(p text) returns text language sql immutable as $$
  select case p
    when 'man utd' then 'manchester united' when 'man united' then 'manchester united' when 'mufc' then 'manchester united' when 'utd' then 'manchester united'
    when 'man city' then 'manchester city' when 'city' then 'manchester city' when 'mcfc' then 'manchester city'
    when 'spurs' then 'tottenham hotspur' when 'tottenham' then 'tottenham hotspur' when 'thfc' then 'tottenham hotspur'
    when 'wolves' then 'wolverhampton wanderers' when 'boro' then 'middlesbrough' when 'forest' then 'nottingham forest'
    when 'psg' then 'paris saint germain' when 'paris sg' then 'paris saint germain' when 'barca' then 'barcelona'
    when 'bvb' then 'borussia dortmund' when 'dortmund' then 'borussia dortmund' when 'inter' then 'inter milan' when 'internazionale' then 'inter milan'
    when 'ac milan' then 'milan' when 'atletico' then 'atletico madrid' when 'atleti' then 'atletico madrid' when 'bayern' then 'bayern munich'
    when 'bournemouth' then 'afc bournemouth' when 'brighton' then 'brighton and hove albion' when 'west brom' then 'west bromwich albion' when 'baggies' then 'west bromwich albion'
    when 'qpr' then 'queens park rangers' when 'sheff wed' then 'sheffield wednesday' when 'sheff utd' then 'sheffield united' when 'leeds' then 'leeds united'
    when 'newcastle' then 'newcastle united' when 'west ham' then 'west ham united' when 'villa' then 'aston villa' when 'palace' then 'crystal palace'
    when 'the emirates' then 'emirates stadium' when 'emirates' then 'emirates stadium' when 'the bernabeu' then 'santiago bernabeu' when 'bernabeu' then 'santiago bernabeu'
    when 'one' then '1' when 'two' then '2' when 'three' then '3' when 'four' then '4' when 'five' then '5' when 'six' then '6' when 'seven' then '7'
    when 'eight' then '8' when 'nine' then '9' when 'ten' then '10' when 'eleven' then '11' when 'twelve' then '12' when 'thirteen' then '13'
    when 'fourteen' then '14' when 'fifteen' then '15' when 'sixteen' then '16' when 'seventeen' then '17' when 'eighteen' then '18' when 'nineteen' then '19' when 'twenty' then '20'
    else p end
$$;

-- Is what they typed the right answer? The whole name, a nickname, or one telling word of it
-- ("Leicester", "Agüero", "Solskjaer"), but not a word every club shares ("United", "City").
create function lomo.bz_matches(p_answer text, p_typed text) returns boolean language sql immutable as $$
  with a as (select lomo.bz_norm(p_answer) as ans), t as (select lomo.bz_alias(lomo.bz_norm(p_typed)) as typed)
  select t.typed <> '' and (
    t.typed = a.ans
    or lomo.bz_alias(a.ans) = t.typed
    -- seasons and scores: "2006-07" = "2006 07", "06/07"; "4-0" = "4 0"
    or (a.ans ~ '^[0-9]{4} [0-9]{2}$' and t.typed in (substr(a.ans, 3), substr(a.ans, 1, 4) || ' ' || substr(a.ans, 1, 2) || substr(a.ans, 6)))
    or (length(t.typed) >= 4 and a.ans ~ ' ' and t.typed = any (
      select w from regexp_split_to_table(a.ans, ' ') w
      where w !~ '^[0-9]+$' and w not in ('united', 'city', 'town', 'athletic', 'rovers', 'wanderers', 'albion', 'county', 'hotspur', 'park', 'stadium', 'road', 'lane',
        'real', 'sporting', 'saint', 'manchester', 'sheffield', 'bristol', 'west', 'north', 'south', 'east', 'milan', 'madrid', 'and', 'hove', 'de', 'van', 'der', 'den', 'da', 'dos', 'sir')))
    -- several telling words in a row ("gunnar solskjaer", "hove albion")
    or (t.typed ~ ' ' and length(t.typed) >= 6 and (' ' || a.ans || ' ') like ('% ' || t.typed || ' %'))
  ) from a, t
$$;

-- 60 seconds, plus a moment for the last answer to arrive
create function lomo.blitz_seconds() returns int language sql immutable as $$ select 60 $$;

create function lomo.blitz_done(p lomo.blitz_players) returns boolean language sql stable as $$
  select p.finished_at is not null or (p.started_at is not null and now() > p.started_at + make_interval(secs => lomo.blitz_seconds() + 3))
$$;

create function lomo.blitz_score(p_game uuid, p_user uuid) returns int language sql stable as $$
  select count(*)::int from lomo.blitz_guesses where game_id = p_game and user_id = p_user and correct
$$;

-- how many questions a player has answered or skipped
create function lomo.blitz_at(p_game uuid, p_user uuid) returns int language sql stable as $$
  select coalesce(max(n), 0) from lomo.blitz_guesses where game_id = p_game and user_id = p_user
$$;

-- Start a Blitz (or a rematch): a run of 30 questions, easy to hard, preferring ones you haven't
-- had in a Blitz. Questions that need the four options to make sense are left out.
create function lomo.blitz_create(p_rematch uuid default null) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_uid uuid := auth.uid(); v_qs uuid[]; v_g lomo.blitz_games;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if p_rematch is not null and not exists (select 1 from blitz_players where game_id = p_rematch and user_id = v_uid) then raise exception 'not_your_game'; end if;
  with had as (
    select distinct unnest(g.questions) as id from blitz_games g join blitz_players p on p.game_id = g.id where p.user_id = v_uid
  ), pick as (
    select q.id, q.difficulty,
      row_number() over (partition by q.difficulty order by (q.id in (select id from had)), random()) as k
    from tb_questions q
    where q.active and q.prompt !~* '(of these|\mnot\M|following)'
  )
  select array_agg(id order by case difficulty when 'easy' then 1 when 'medium' then 2 else 3 end, random()) into v_qs
  from pick where k <= case difficulty when 'easy' then 10 when 'medium' then 12 else 8 end;
  if coalesce(cardinality(v_qs), 0) < 5 then raise exception 'no_question'; end if;
  insert into blitz_games (questions, created_by, rematch_of) values (v_qs, v_uid, p_rematch) returning * into v_g;
  insert into blitz_players (game_id, user_id) values (v_g.id, v_uid);
  return jsonb_build_object('id', v_g.id, 'code', v_g.code);
end $$;

-- Everything the screen needs. Your current question while you play; once your turn is over, a
-- review of the questions with the answers, and your friend's ticks once they've played too.
create function lomo.blitz_view(p_code text) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_uid uuid := auth.uid(); v_g lomo.blitz_games; v_me lomo.blitz_players; v_them lomo.blitz_players; v_done boolean; v_them_done boolean; v_at int; v_players jsonb; v_reach int;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select * into v_g from blitz_games where code = upper(trim(p_code));
  if v_g.id is null then raise exception 'blitz_not_found'; end if;
  select * into v_me from blitz_players where game_id = v_g.id and user_id = v_uid;
  select * into v_them from blitz_players where game_id = v_g.id and user_id <> v_uid;
  v_done := v_me.user_id is not null and blitz_done(v_me);
  v_them_done := v_them.user_id is not null and blitz_done(v_them);
  v_at := case when v_me.user_id is not null then blitz_at(v_g.id, v_uid) else 0 end;
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', p.user_id, 'name', pr.display_name, 'me', p.user_id = v_uid,
      'state', case when blitz_done(p) then 'done' when p.started_at is not null then 'playing' else 'waiting' end,
      'score', case when blitz_done(p) then blitz_score(v_g.id, p.user_id) end,
      'guesses', null
    ) order by p.joined_at), '[]')
  into v_players from blitz_players p join profiles pr on pr.id = p.user_id where p.game_id = v_g.id;
  -- the review covers every question either of you reached (theirs only once they're done)
  v_reach := greatest(v_at, case when v_them_done then blitz_at(v_g.id, v_them.user_id) else 0 end);
  return jsonb_build_object(
    'id', v_g.id, 'code', v_g.code, 'created_at', v_g.created_at, 'players', v_players,
    'seconds', blitz_seconds(), 'pool', null,
    'can_join', v_me.user_id is null and (select count(*) from blitz_players where game_id = v_g.id) < 2,
    'prompt', case when v_me.started_at is not null and not v_done and v_at < cardinality(v_g.questions)
      then (select prompt from tb_questions where id = v_g.questions[v_at + 1]) end,
    'q_number', case when v_me.started_at is not null and not v_done then v_at + 1 end,
    'started_at', v_me.started_at, 'server_now', now(), 'mode', 'quickfire',
    'finished', v_done, 'missed', null,
    'review', case when v_done then (
      select coalesce(jsonb_agg(jsonb_build_object(
          'n', i, 'prompt', q.prompt, 'answer', q.answer,
          'me', (select jsonb_build_object('raw', x.raw, 'correct', x.correct) from blitz_guesses x where x.game_id = v_g.id and x.user_id = v_uid and x.n = i),
          'them', case when v_them_done then (select jsonb_build_object('raw', x.raw, 'correct', x.correct) from blitz_guesses x where x.game_id = v_g.id and x.user_id = v_them.user_id and x.n = i) end
        ) order by i), '[]')
      from generate_series(1, least(v_reach, cardinality(v_g.questions))) i join tb_questions q on q.id = v_g.questions[i]) end
  );
end $$;

-- Your go: joins you if there's room, starts your clock (once) and gives you the first question.
create function lomo.blitz_start(p_code text) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_uid uuid := auth.uid(); v_g lomo.blitz_games;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select * into v_g from blitz_games where code = upper(trim(p_code)) for update;
  if v_g.id is null then raise exception 'blitz_not_found'; end if;
  if not exists (select 1 from blitz_players where game_id = v_g.id and user_id = v_uid) then
    if (select count(*) from blitz_players where game_id = v_g.id) >= 2 then raise exception 'blitz_full'; end if;
    insert into blitz_players (game_id, user_id) values (v_g.id, v_uid);
  end if;
  update blitz_players set started_at = now() where game_id = v_g.id and user_id = v_uid and started_at is null;
  return blitz_view(p_code);
end $$;

-- One typed answer for the current question ('' skips it), then on to the next.
create function lomo.blitz_guess(p_code text, p_answer text) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_uid uuid := auth.uid(); v_g lomo.blitz_games; v_me lomo.blitz_players; v_n int; v_q lomo.tb_questions; v_ok boolean; v_raw text := left(trim(coalesce(p_answer, '')), 80);
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select * into v_g from blitz_games where code = upper(trim(p_code));
  select * into v_me from blitz_players where game_id = v_g.id and user_id = v_uid for update;
  if v_me.started_at is null then raise exception 'blitz_not_started'; end if;
  if blitz_done(v_me) then raise exception 'blitz_time_up'; end if;
  v_n := blitz_at(v_g.id, v_uid) + 1;
  if v_n > cardinality(v_g.questions) then raise exception 'blitz_time_up'; end if;
  select * into v_q from tb_questions where id = v_g.questions[v_n];
  v_ok := bz_matches(v_q.answer, v_raw);
  insert into blitz_guesses (game_id, user_id, n, raw, correct) values (v_g.id, v_uid, v_n, v_raw, v_ok);
  -- ran out of questions: that's your turn done
  if v_n >= cardinality(v_g.questions) then
    update blitz_players set finished_at = now() where game_id = v_g.id and user_id = v_uid and finished_at is null;
  end if;
  return jsonb_build_object(
    'correct', v_ok, 'name', case when v_ok then v_q.answer end, 'answer', case when not v_ok then v_q.answer end,
    'empty', v_raw = '', 'score', blitz_score(v_g.id, v_uid),
    'next', case when v_n < cardinality(v_g.questions) then (select prompt from tb_questions where id = v_g.questions[v_n + 1]) end,
    'q_number', v_n + 1);
end $$;

-- Done (or out of time).
create function lomo.blitz_finish(p_code text) returns jsonb
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  update blitz_players p set finished_at = least(now(), p.started_at + make_interval(secs => blitz_seconds()))
  from blitz_games g where g.id = p.game_id and g.code = upper(trim(p_code)) and p.user_id = v_uid and p.started_at is not null and p.finished_at is null;
  return blitz_view(p_code);
end $$;

-- Your Blitzes, newest first: whose turn it is and how it ended.
create function lomo.blitz_mine() returns jsonb
language sql stable security definer set search_path = lomo, extensions, public as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
    select jsonb_build_object(
      'code', g.code, 'created_at', g.created_at,
      'my_state', case when blitz_done(me) then 'done' when me.started_at is not null then 'playing' else 'waiting' end,
      'my_score', case when blitz_done(me) then blitz_score(g.id, me.user_id) end,
      'them', (select jsonb_build_object('name', pr.display_name, 'state', case when blitz_done(o) then 'done' when o.started_at is not null then 'playing' else 'waiting' end,
                 'score', case when blitz_done(o) and blitz_done(me) then blitz_score(g.id, o.user_id) end)
               from blitz_players o join profiles pr on pr.id = o.user_id where o.game_id = g.id and o.user_id <> me.user_id)
    ) as x
    from blitz_players me join blitz_games g on g.id = me.game_id
    where me.user_id = auth.uid() and g.created_at > now() - interval '30 days'
    order by g.created_at desc limit 20
  ) t
$$;

revoke execute on function lomo.blitz_done(lomo.blitz_players), lomo.blitz_score(uuid, uuid), lomo.blitz_at(uuid, uuid) from public, anon, authenticated;
revoke execute on function lomo.blitz_create(uuid), lomo.blitz_view(text), lomo.blitz_start(text), lomo.blitz_guess(text, text), lomo.blitz_finish(text), lomo.blitz_mine() from public, anon;
grant execute on function lomo.blitz_create(uuid), lomo.blitz_view(text), lomo.blitz_start(text), lomo.blitz_guess(text, text), lomo.blitz_finish(text), lomo.blitz_mine() to authenticated;
