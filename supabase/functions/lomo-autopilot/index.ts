// LEAGUE OF MY OWN Autopilot: called every 30 seconds (see supabase/cron.sql). While a game is on, or about
// to be, it syncs on every call so live scores are never more than about half a minute old; otherwise it
// syncs every 5 minutes and the other calls return straight away. Every step is safe to repeat.
//
//  1. Competitions: season dates and the current matchday               (every 6 hours)
//  2. Teams:        clubs, colours and squads (for season predictions)   (every 12 hours)
//  3. Matches:      every fixture, kick-off time, live score and 90-minute result (every run)
//  3a. Quicker:     ESPN's scoreboard runs minutes ahead of football-data, so goals, half-time and
//                   full time (after 90 minutes) show from ESPN straight away; football-data's
//                   result takes over once it has one
//  3c. Clock:       while a game is on, the real minute ("68'", "45'+2'", "HT") from ESPN's public
//                   scoreboard, or BBC Sport's when ESPN has none; no reading means the card just
//                   says LIVE (never a guess)
//  4. Lock:         season predictions lock at the first kick-off on New Year's Day
//  5. Season:       when the last match is played, the season predictions are settled from the
//                   final table and the scorers list (clean sheets and red cards: an admin confirms)
//  6. TOP BINS:     today's questions are picked (the bank is checked when it's built)
//  7. Remind:       an hour before kick-off, anyone playing that competition who still has a match
//                   in that slot to score gets one nudge (never any results)
//  8. Results:      when a round is all played, everyone who called any of it gets one push with
//                   their points and where it left them in their groups
//
// POST {}                (service-role key: the scheduler)
// POST { force: true }   (admin: refresh teams and competitions now, not on their timer)
//
// Needs the secret FOOTBALL_DATA_TOKEN (a free football-data.org key).
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { reminderMessage, reminderTargets } from '../_shared/football/remind.ts';
import { doneRounds, matchPoints, resultsMessage, type DoneRound } from '../_shared/football/results.ts';
import { bestMove, withRound, type GroupTotals } from '../_shared/football/movement.ts';
import { bbcClocksFor, bbcEvents, bbcUrl, clocksFor, espnUrl, readingsFor, withEspn, type ClockMatch } from '../_shared/football/clock.ts';
import { COMPETITIONS, FOOTBALL_DATA, clResults, lockTime, matchRow, playerRows, plResults, rankMap, seasonOver, teamRow, type CompetitionId } from '../_shared/football/feed.ts';

// deno-lint-ignore no-explicit-any
type Db = SupabaseClient<any, any, any>;
// deno-lint-ignore no-explicit-any
type Json = Record<string, any>;

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const token = Deno.env.get('FOOTBALL_DATA_TOKEN') ?? '';
/** this season's predictions lock on this day (at its first kick-off) */
const LOCK_DAY: Record<number, string> = { 2026: '2027-01-01' };
const HOUR = 3_600_000;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
/**
 * Sync on this call? Yes while a game is on or about to be (kick-off from 10 minutes from now back to
 * 2.5 hours ago, or still marked live), else only if the last sync was 5 minutes or more ago.
 */
async function busy(db: Db, now: number): Promise<boolean> {
  const from = new Date(now - 150 * 60_000).toISOString();
  const to = new Date(now + 10 * 60_000).toISOString();
  const { count: soon } = await db.from('matches').select('id', { count: 'exact', head: true }).gte('kickoff', from).lte('kickoff', to);
  if (soon) return true;
  const { count: on } = await db.from('matches').select('id', { count: 'exact', head: true }).in('status', ['IN_PLAY', 'PAUSED']);
  if (on) return true;
  const { data: last } = await db.from('autopilot_runs').select('ran_at').order('ran_at', { ascending: false }).limit(1).maybeSingle();
  return !last || now - Date.parse(last.ran_at) >= 5 * 60_000 - 15_000;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(url, serviceKey, { auth: { persistSession: false }, db: { schema: 'lomo' } });
  const auth = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const body = await req.json().catch(() => ({}));
  if (!(await isServerKey(auth))) {
    const { data: u } = await db.auth.getUser(auth);
    const { data: p } = u.user ? await db.from('profiles').select('is_admin').eq('id', u.user.id).single() : { data: null };
    if (!p?.is_admin) return json({ error: { code: 'forbidden', message: 'Admins only' } }, 403);
  }
  const log: string[] = [];
  try {
    if (!body.force && !(await busy(db, Date.now()))) return json({ ok: true, skipped: true });
    if (!token) throw new Error('FOOTBALL_DATA_TOKEN is not set (Supabase → Edge Functions → Secrets)');
    await run(db, Date.now(), log, !!body.force);
    await db.from('autopilot_runs').insert({ ok: true, log });
    await db.from('autopilot_runs').delete().lt('ran_at', new Date(Date.now() - 3 * 24 * HOUR).toISOString());
    return json({ ok: true, log });
  } catch (e) {
    log.push(`FAILED: ${String((e as Error).message ?? e)}`);
    await db.from('autopilot_runs').insert({ ok: false, log });
    return json({ ok: false, log }, 500);
  }
});

/** football-data.org allows 10 requests a minute on the free plan: each run uses 2 to 8. */
async function fd(path: string): Promise<Json> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${FOOTBALL_DATA}${path}`, { headers: { 'X-Auth-Token': token, Accept: 'application/json' } });
    if (res.status === 429 && attempt === 0) { await new Promise((r) => setTimeout(r, 7000)); continue; }
    if (!res.ok) throw new Error(`football-data ${res.status} for ${path}`);
    return await res.json();
  }
  throw new Error(`football-data rate limit for ${path}`);
}

/** Fetch at most every `everyMs` (remembered in history_cache), unless forced. */
async function cached(db: Db, path: string, everyMs: number, now: number, force: boolean): Promise<Json | null> {
  const { data: hit } = await db.from('history_cache').select('body, fetched_at').eq('path', path).maybeSingle();
  if (hit && !force && now - Date.parse(hit.fetched_at) < everyMs) return null;
  const body = await fd(path);
  await db.from('history_cache').upsert({ path, body: { at: new Date(now).toISOString() }, fetched_at: new Date(now).toISOString() });
  return body;
}

async function run(db: Db, now: number, log: string[], force: boolean) {
  const { data: comps } = await db.from('competitions').select('*');
  const plKickoffs: string[] = [];
  for (const c of comps ?? []) {
    const id = c.id as CompetitionId;
    if (!COMPETITIONS.includes(id)) continue;
    // 1. competition
    const info = await cached(db, `/competitions/${id}`, 6 * HOUR, now, force);
    if (info?.currentSeason) {
      await db.from('competitions').update({
        starts_on: info.currentSeason.startDate, ends_on: info.currentSeason.endDate, current_matchday: info.currentSeason.currentMatchday ?? null,
      }).eq('id', id);
    }
    // 2. teams and squads
    const teams = await cached(db, `/competitions/${id}/teams?season=${c.season}`, 12 * HOUR, now, force);
    if (teams?.teams?.length) {
      const rows = uniq(teams.teams.map(teamRow));
      await must(db.from('teams').upsert(rows));
      await must(db.from('team_competitions').upsert(rows.map((t: Json) => ({ team_id: t.id, competition_id: id }))));
      const players = uniq(teams.teams.flatMap(playerRows));
      for (let i = 0; i < players.length; i += 500) await must(db.from('players').upsert(players.slice(i, i + 500)));
      log.push(`${id}: ${rows.length} teams, ${players.length} players`);
    }
    // 3. matches
    const m = await fd(`/competitions/${id}/matches?season=${c.season}`);
    const matches: Json[] = m.matches ?? [];
    let rows = uniq(matches.map((x) => matchRow(x, id, c.season)));
    // a club the teams list didn't have yet (a knockout newcomer): add it so the match can be stored
    const { data: known } = await db.from('teams').select('id');
    const have = new Set((known ?? []).map((t) => t.id));
    const missing = new Map<number, Json>();
    for (const x of matches) for (const t of [x.homeTeam, x.awayTeam]) if (t?.id && !have.has(t.id)) missing.set(t.id, t);
    if (missing.size) await must(db.from('teams').upsert([...missing.values()].map(teamRow)));
    // 3a. ESPN's scoreboard is minutes ahead of football-data: half-time, full time and goals as they happen
    const espn = await espnNow(db, id, rows, now, log).catch((e) => { log.push(`${id} ESPN: ${(e as Error).message}`); return null; });
    if (espn) rows = espn.rows;
    for (let i = 0; i < rows.length; i += 500) await must(db.from('matches').upsert(rows.slice(i, i + 500).map((r) => ({ ...r, updated_at: new Date(now).toISOString() }))));
    const done = rows.filter((r) => r.home_goals !== null).length;
    const on = rows.filter((r) => r.live_home !== null).length;
    log.push(`${id}: ${rows.length} matches (${done} played${on ? `, ${on} on now` : ''})`);
    if (id === 'PL') plKickoffs.push(...rows.map((r) => r.kickoff));
    // 3b. table positions before kick-off (for the upset meter), every 3 hours
    const standings = await cached(db, `/competitions/${id}/standings?season=${c.season}`, 3 * HOUR, now, force).catch(() => null);
    if (standings) {
      const ranks = rankMap(standings);
      if (Object.keys(ranks).length) {
        const { data: n } = await db.rpc('set_team_ranks', { p_competition: id, p_ranks: ranks });
        if (n) log.push(`${id}: table positions on ${n} upcoming match(es)`);
      }
    }
    // 3c. the real match clock while a game's on
    await clocks(db, id, rows, now, log, espn?.events).catch((e) => log.push(`${id} clock: ${(e as Error).message}`));
    // 5. the end of the season
    if (!c.season_settled_at && seasonOver(matches)) await settleSeason(db, id, matches, now, log);
    // 8. results pushes for rounds that have just finished
    for (const round of doneRounds(rows, now)) await results(db, c, round, log).catch((e) => log.push(`${id} results: ${(e as Error).message}`));
  }
  // 4. season predictions lock at the first Premier League kick-off on the lock day
  for (const c of comps ?? []) {
    const day = LOCK_DAY[c.season];
    if (!day || !plKickoffs.length) continue;
    const at = lockTime(plKickoffs, day, c.picks_lock_at, now);
    if (Date.parse(at) !== Date.parse(c.picks_lock_at)) {
      await db.from('competitions').update({ picks_lock_at: at }).eq('id', c.id);
      log.push(`${c.id}: season predictions lock at ${at}`);
    }
  }
  // 6. TOP BINS: today's questions
  const { error } = await db.rpc('tb_ensure_day', { p_day: new Date(now).toISOString().slice(0, 10) });
  if (error && !/does not exist/.test(error.message)) log.push(`TOP BINS: ${error.message}`);
  // 7. reminders
  await remind(db, comps ?? [], now, log);
}

type Row = ReturnType<typeof matchRow>;

/** The club names ESPN might use for our matches' teams. */
async function espnMatches(db: Db, rows: Row[]): Promise<ClockMatch[]> {
  const ids = [...new Set(rows.flatMap((r) => [r.home_team_id, r.away_team_id]).filter((x): x is number => x != null))];
  if (!ids.length) return [];
  const { data: teams } = await db.from('teams').select('id, name, short_name, tla').in('id', ids);
  const names = (id: number | null) => { const t = (teams ?? []).find((x) => x.id === id); return t ? [t.name, t.short_name, t.tla].filter(Boolean) : []; };
  return rows.map((r) => ({ id: r.id, kickoff: r.kickoff, home: names(r.home_team_id), away: names(r.away_team_id) }));
}

/** ESPN's scoreboard for each of these days (UTC dates). */
async function espnEvents(comp: CompetitionId, days: string[]): Promise<Json[]> {
  const events: Json[] = [];
  for (const day of [...new Set(days)]) {
    const res = await fetch(espnUrl(comp, day), { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (res.ok) events.push(...((await res.json()).events ?? []));
  }
  return events;
}

/**
 * Matches that have kicked off and football-data doesn't call finished yet: ESPN's live score,
 * half-time and full time go on them now (see withEspn). Returns the rows to save and ESPN's
 * events (the clock reads the same ones).
 */
async function espnNow(db: Db, comp: CompetitionId, rows: Row[], now: number, log: string[]): Promise<{ rows: Row[]; events: Json[] } | null> {
  const watch = rows.filter((r) => ['SCHEDULED', 'TIMED', 'IN_PLAY', 'PAUSED'].includes(r.status) && Date.parse(r.kickoff) <= now + 2 * 60_000 && Date.parse(r.kickoff) >= now - 4 * HOUR);
  if (!watch.length) return null;
  const [events, ours, { data: before }] = await Promise.all([
    espnEvents(comp, watch.map((r) => r.kickoff.slice(0, 10))),
    espnMatches(db, watch),
    db.from('matches').select('id, status, home_goals, away_goals').in('id', watch.map((r) => r.id)),
  ]);
  const read = readingsFor(events, ours);
  const prev = new Map((before ?? []).map((b) => [b.id as number, b]));
  const ids = new Set(watch.map((r) => r.id));
  let ft = 0, ht = 0;
  const out = rows.map((r) => {
    if (!ids.has(r.id)) return r;
    const m = withEspn(r, read.get(r.id), prev.get(r.id) as Pick<Row, 'status' | 'home_goals' | 'away_goals'> | undefined);
    if (m.status === 'FINISHED' && r.status !== 'FINISHED') ft++;
    else if (m.status === 'PAUSED' && r.status !== 'PAUSED') ht++;
    return m;
  });
  log.push(`${comp}: ESPN read ${read.size} of ${watch.length} on${ft ? `, ${ft} full time before football-data` : ''}${ht ? `, ${ht} at half-time` : ''}`);
  return { rows: out, events };
}

/** BBC Sport's scores for each of these days (UTC dates). */
async function bbcEventsFor(comp: CompetitionId, days: string[]): Promise<Json[]> {
  const events: Json[] = [];
  for (const day of [...new Set(days)]) {
    const res = await fetch(bbcUrl(comp, day), { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
    if (res.ok) events.push(...bbcEvents(await res.json()));
  }
  return events;
}

/** Saves each live match's clock (ESPN, else BBC Sport); clears it once a match is no longer on. */
async function clocks(db: Db, comp: CompetitionId, rows: Row[], now: number, log: string[], known?: Json[]) {
  const on = rows.filter((r) => r.status === 'IN_PLAY' || r.status === 'PAUSED' || r.status === 'SUSPENDED');
  const stamp = new Date(now).toISOString();
  // anything that isn't on any more: no clock
  await db.from('matches').update({ live_clock: null, live_clock_at: null }).eq('competition_id', comp).not('live_clock', 'is', null).not('status', 'in', '(IN_PLAY,PAUSED,SUSPENDED)');
  if (!on.length) return;
  const ours = await espnMatches(db, on);
  const days = on.map((r) => r.kickoff.slice(0, 10));
  const events = known ?? await espnEvents(comp, days).catch(() => [] as Json[]);
  const got = clocksFor(events, ours);
  // ESPN has no clear minute for some: BBC Sport's instead
  const missing = ours.filter((m) => !got.get(m.id));
  let fromBbc = 0;
  if (missing.length) {
    const bbc = bbcClocksFor(await bbcEventsFor(comp, days).catch(() => [] as Json[]), missing);
    for (const [id, clock] of bbc) if (clock) { got.set(id, clock); fromBbc++; }
  }
  for (const m of on) {
    const clock = got.get(m.id) ?? null;
    // no reading this time: leave the last one; the app ignores it once it's a few minutes old
    if (clock) await db.from('matches').update({ live_clock: clock, live_clock_at: stamp }).eq('id', m.id);
  }
  log.push(`${comp}: clock on ${[...got.values()].filter(Boolean).length} of ${on.length} live${fromBbc ? ` (${fromBbc} from BBC)` : ''}`);
}

async function remind(db: Db, comps: Json[], now: number, log: string[]) {
  const { data: soon } = await db.from('matches').select('id, competition_id, kickoff, season')
    .gt('kickoff', new Date(now).toISOString()).lte('kickoff', new Date(now + HOUR).toISOString());
  if (!soon?.length) return;
  const { data: people } = await db.from('profiles').select('id, push_token').not('push_token', 'is', null);
  if (!people?.length) return;
  const ids = people.map((p) => p.id);
  const tokens = new Map(people.map((p) => [p.id, p.push_token as string]));
  const [{ data: predicted }, players] = await Promise.all([
    db.from('predictions').select('user_id, match_id').in('match_id', soon.map((m) => m.id)).in('user_id', ids),
    // who has played each competition this season (at least one prediction)
    Promise.all(comps.filter((c) => soon.some((m) => m.competition_id === c.id)).map(async (c) => {
      const { data } = await db.from('predictions').select('user_id, matches!inner(competition_id, season)')
        .in('user_id', ids).eq('matches.competition_id', c.id).eq('matches.season', c.season).range(0, 49999);
      return [...new Set((data ?? []).map((r) => r.user_id as string))].map((user_id) => ({ user_id, competition_id: c.id as string }));
    })).then((x) => x.flat()),
  ]);
  let sent = 0;
  for (const n of reminderTargets(soon, predicted ?? [], players, now)) {
    if (!(await once(db, `remind:${n.slot}:${n.user}`))) continue;
    await push([tokens.get(n.user)!], reminderMessage(n.left, n.competition));
    sent++;
  }
  if (sent) log.push(`Reminders: ${sent} sent`);
}

/** "Matchday 14 is done: 17 pts. 3 exact scores. You're up to 2nd in Sunday League." Once per round. */
async function results(db: Db, comp: Json, round: DoneRound, log: string[]) {
  const key = `results:${comp.id}:${comp.season}:${round.key}`;
  const { data: seen } = await db.from('notification_log').select('key').eq('key', key).maybeSingle();
  if (seen || !(await once(db, key))) return;
  const { data: calls } = await db.from('predictions').select('user_id, match_id, home, away').in('match_id', round.ids);
  const callers = [...new Set((calls ?? []).map((p) => p.user_id as string))];
  if (!callers.length) return;
  const { data: people } = await db.from('profiles').select('id, push_token').in('id', callers).not('push_token', 'is', null);
  if (!people?.length) return;
  const ids = people.map((p) => p.id as string);
  // their groups, and everyone in them
  const { data: mine } = await db.from('memberships').select('group_id, user_id').in('user_id', ids).is('left_at', null);
  const groupIds = [...new Set((mine ?? []).map((m) => m.group_id as string))];
  const [{ data: groups }, { data: members }] = groupIds.length
    ? await Promise.all([db.from('groups').select('id, name').in('id', groupIds), db.from('memberships').select('group_id, user_id').in('group_id', groupIds).is('left_at', null)])
    : [{ data: [] as Json[] }, { data: [] as Json[] }];
  const everyone = [...new Set([...ids, ...(members ?? []).map((m) => m.user_id as string)])];
  // the season so far: every played match of this competition, and everyone's calls on them
  const { data: season } = await db.from('predictions').select('user_id, match_id, home, away, matches!inner(competition_id, season, status, home_goals, away_goals)')
    .in('user_id', everyone).eq('matches.competition_id', comp.id).eq('matches.season', comp.season).eq('matches.status', 'FINISHED').range(0, 99999);
  const inRound = new Set(round.ids);
  const before = new Map<string, number>();
  const scored = new Map<string, number>();
  const exact = new Map<string, number>();
  for (const p of season ?? []) {
    const m = p.matches as Json;
    if (m.home_goals === null || m.away_goals === null) continue;
    const pts = matchPoints(p.home, p.away, m.home_goals, m.away_goals);
    const into = inRound.has(p.match_id) ? scored : before;
    into.set(p.user_id, (into.get(p.user_id) ?? 0) + pts);
    if (inRound.has(p.match_id) && pts === 5) exact.set(p.user_id, (exact.get(p.user_id) ?? 0) + 1);
  }
  const totals: GroupTotals[] = (groups ?? []).map((g) => {
    const who = (members ?? []).filter((m) => m.group_id === g.id).map((m) => m.user_id as string);
    const b = new Map(who.map((u) => [u, before.get(u) ?? 0]));
    return { id: g.id, name: g.name, before: b, after: withRound(b, new Map(who.map((u) => [u, scored.get(u) ?? 0]))) };
  });
  let sent = 0;
  for (const p of people) {
    const theirs = totals.filter((g) => (mine ?? []).some((m) => m.user_id === p.id && m.group_id === g.id));
    await push([p.push_token as string], resultsMessage(round.label, scored.get(p.id) ?? 0, exact.get(p.id) ?? 0, bestMove(p.id, theirs)));
    sent++;
  }
  log.push(`${comp.id} ${round.label}: ${sent} results pushes`);
}

/** Record a notification; false if it's already gone out (so each is sent once). */
async function once(db: Db, key: string): Promise<boolean> {
  const { error } = await db.from('notification_log').insert({ key });
  return !error;
}

/** Expo push, in batches of 100. Reminders never contain results; results pushes come after the round is over. */
async function push(tokens: string[], msg: { title: string; body: string }) {
  const valid = [...new Set(tokens.filter((t) => t?.startsWith('ExponentPushToken')))];
  for (let i = 0; i < valid.length; i += 100) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(valid.slice(i, i + 100).map((to) => ({ to, sound: 'default', ...msg, data: { url: '/' } }))),
    }).catch(() => {});
  }
}

async function settleSeason(db: Db, id: CompetitionId, matches: Json[], now: number, log: string[]) {
  const scorers = (await fd(`/competitions/${id}/scorers?limit=100`)).scorers ?? [];
  const answers = id === 'PL' ? plResults(await fd(`/competitions/${id}/standings`), scorers) : clResults(matches, scorers);
  if (!Object.keys(answers).length) { log.push(`${id}: season over, waiting for the final table`); return; }
  await must(db.from('season_results').upsert(Object.entries(answers).map(([category, a]) => ({ competition_id: id, category, answers: a }))));
  await db.from('competitions').update({ season_settled_at: new Date(now).toISOString() }).eq('id', id);
  log.push(`${id}: season settled (${Object.keys(answers).join(', ')})${id === 'PL' ? ': confirm clean sheets and red cards in Admin' : ''}`);
}

/** The feed sometimes lists a player (or club) twice: one row per id, or the upsert fails. */
const uniq = <T extends { id: number }>(rows: T[]): T[] => [...new Map(rows.map((r) => [r.id, r])).values()];

async function must<T extends { error: { message: string } | null }>(p: PromiseLike<T>): Promise<T> {
  const r = await p;
  if (r.error) throw new Error(r.error.message);
  return r;
}

/** The scheduler's server key (legacy service_role or sb_secret_), confirmed with Supabase Auth. */
async function isServerKey(t: string): Promise<boolean> {
  if (!t) return false;
  if (t === serviceKey) return true;
  if (!t.startsWith('sb_secret_') && !t.startsWith('eyJ')) return false;
  const res = await fetch(`${url}/auth/v1/admin/users?per_page=1`, { headers: { apikey: t, Authorization: `Bearer ${t}` } }).catch(() => null);
  return !!res && res.ok;
}
