/**
 * The real match clock ("68'", "45'+2'", "HT") from ESPN's public scoreboard, matched to our
 * matches. football-data.org's free feed only says a game is on, not the minute, and we never
 * guess: no reading for a match means the card just says LIVE. Pure, see __tests__/clock.test.ts.
 */
// deno-lint-ignore no-explicit-any
type Json = Record<string, any>;

export const ESPN_LEAGUE: Record<string, string> = { PL: 'eng.1', CL: 'uefa.champions' };
export const espnUrl = (comp: string, day: string) =>
  `https://site.api.espn.com/apis/site/v2/sports/soccer/${ESPN_LEAGUE[comp]}/scoreboard?dates=${day.replaceAll('-', '')}`;

export interface ClockMatch { id: number; kickoff: string; home: string[]; away: string[] }

/** Words that don't tell clubs apart. */
const NOISE = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'as', 'fk', 'sk', 'club', 'de', 'the', 'and', 'city', 'united', 'town', 'real', 'sporting', 'hove', 'albion', 'calcio', 'football', 'manchester', 'man']);
const words = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !NOISE.has(w));

/** Do two sets of names (full, short, three-letter code) describe the same club? */
export function sameClub(ours: string[], theirs: string[]): boolean {
  const a = ours.filter(Boolean), b = theirs.filter(Boolean);
  const exact = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (a.some((x) => b.some((y) => exact(x) === exact(y)))) return true;
  const wa = new Set(a.flatMap(words));
  return b.flatMap(words).some((w) => wa.has(w) || [...wa].some((v) => (v.length >= 5 && w.startsWith(v)) || (w.length >= 5 && v.startsWith(w))));
}

/** "68'" / "45'+2'" while it's being played, "HT" at the break; null for anything else. */
export function clockOf(status: Json | undefined): string | null {
  if (!status) return null;
  const name = status.type?.name as string | undefined;
  if (!name) return null;
  if (name === 'STATUS_HALFTIME') return 'HT';
  if (['STATUS_FIRST_HALF', 'STATUS_SECOND_HALF', 'STATUS_IN_PROGRESS'].includes(name)) {
    const c = String(status.displayClock ?? status.type?.shortDetail ?? '').trim();
    return /^\d{1,3}'(\+\d{1,2}'?)?$/.test(c) ? c : null;
  }
  // extra time and other pauses: ESPN's own short label ("ET 97'", "Delayed"), kept short
  if (['STATUS_EXTRA_TIME', 'STATUS_END_OF_REGULATION', 'STATUS_DELAYED', 'STATUS_SUSPENDED', 'STATUS_ABANDONED'].includes(name)) {
    const d = String(status.type?.shortDetail ?? '').trim();
    return d && d.length <= 12 ? d : null;
  }
  return null;
}

/** Our match id → its ESPN event, for every event we can pin to exactly one of our matches. */
function pinned(events: Json[], ours: ClockMatch[]): Map<number, Json> {
  const out = new Map<number, Json>();
  for (const e of events ?? []) {
    const comp = e?.competitions?.[0];
    const side = (h: string) => comp?.competitors?.find((t: Json) => t.homeAway === h)?.team ?? {};
    const home = side('home'), away = side('away');
    const names = (t: Json) => [t.displayName, t.shortDisplayName, t.name, t.abbreviation, t.location].filter(Boolean) as string[];
    const at = Date.parse(e.date ?? comp?.date ?? '');
    // same kick-off (ESPN rounds to the minute), same two clubs, the right way round
    const hits = ours.filter((m) => Math.abs(Date.parse(m.kickoff) - at) <= 60_000 && sameClub(m.home, names(home)) && sameClub(m.away, names(away)));
    if (hits.length === 1) out.set(hits[0].id, e);
  }
  return out;
}

/** Our match id → its clock, for every ESPN event we can pin to exactly one of our matches. */
export function clocksFor(events: Json[], ours: ClockMatch[]): Map<number, string | null> {
  const out = new Map<number, string | null>();
  for (const [id, e] of pinned(events, ours)) out.set(id, clockOf(e.status ?? e?.competitions?.[0]?.status));
  return out;
}

// ── the score as soon as it happens ─────────────────────────────────────────────────────────
/**
 * What ESPN says right now: playing, half-time or full time, with the score. football-data.org's
 * free feed runs several minutes behind (full time can take 5 to 10 minutes to show), ESPN's
 * scoreboard is near real time. Full time only counts for a match that ended after 90 minutes
 * ("FT"): a knockout that went to extra time or penalties waits for football-data, whose 90-minute
 * score is the one that counts.
 */
export interface Reading { state: 'live' | 'ht' | 'ft'; home: number; away: number }

const goals = (v: unknown): number | null => {
  const n = typeof v === 'object' && v !== null ? Number((v as Json).value ?? (v as Json).displayValue) : Number(v);
  return v !== '' && v !== null && v !== undefined && Number.isInteger(n) && n >= 0 && n < 50 ? n : null;
};

export function readingOf(e: Json): Reading | null {
  const comp = e?.competitions?.[0];
  const status = e?.status ?? comp?.status;
  const name = status?.type?.name as string | undefined;
  const score = (h: string) => goals(comp?.competitors?.find((t: Json) => t.homeAway === h)?.score);
  const home = score('home'), away = score('away');
  if (!name || home === null || away === null) return null;
  if (name === 'STATUS_HALFTIME') return { state: 'ht', home, away };
  if (['STATUS_FIRST_HALF', 'STATUS_SECOND_HALF', 'STATUS_IN_PROGRESS'].includes(name)) return { state: 'live', home, away };
  const short = String(status?.type?.shortDetail ?? '').trim().toUpperCase();
  if (status?.type?.completed === true && (name === 'STATUS_FULL_TIME' || (name === 'STATUS_FINAL' && short === 'FT'))) return { state: 'ft', home, away };
  return null;
}

/** Our match id → what ESPN says about it (only the matches it can pin and clearly read). */
export function readingsFor(events: Json[], ours: ClockMatch[]): Map<number, Reading> {
  const out = new Map<number, Reading>();
  for (const [id, e] of pinned(events, ours)) {
    const r = readingOf(e);
    if (r) out.set(id, r);
  }
  return out;
}

export interface ScoreRow { id: number; status: string; home_goals: number | null; away_goals: number | null; live_home: number | null; live_away: number | null }
const NOT_YET = ['SCHEDULED', 'TIMED', 'IN_PLAY', 'PAUSED'];

/**
 * football-data's row with ESPN's quicker news on top. football-data saying FINISHED always wins
 * (its 90-minute score is the official one). Before that: ESPN's full time makes it FINISHED at
 * once; ESPN's half-time makes it PAUSED; ESPN's live score is shown. A match we already marked
 * finished from ESPN stays finished while football-data catches up, even on a run where ESPN
 * can't be read.
 */
export function withEspn<T extends ScoreRow>(row: T, r: Reading | undefined, before?: Pick<ScoreRow, 'status' | 'home_goals' | 'away_goals'> | null): T {
  if (row.status === 'FINISHED' || !NOT_YET.includes(row.status)) return row;
  if (r?.state === 'ft') return { ...row, status: 'FINISHED', home_goals: r.home, away_goals: r.away, live_home: null, live_away: null };
  if (before?.status === 'FINISHED' && before.home_goals !== null && before.away_goals !== null) {
    return { ...row, status: 'FINISHED', home_goals: before.home_goals, away_goals: before.away_goals, live_home: null, live_away: null };
  }
  if (r) return { ...row, status: r.state === 'ht' ? 'PAUSED' : 'IN_PLAY', home_goals: null, away_goals: null, live_home: r.home, live_away: r.away };
  return row;
}

// ── a second source for the clock: BBC Sport ──────────────────────────────────────────────────
/**
 * When ESPN can't be read (down, slow, or it can't place a match), BBC Sport's scores feed gives
 * the minute too ("28'", "45'+2'", "HT"). Same rule: no clear reading, no clock.
 */
const BBC_TOURNAMENT: Record<string, string> = { PL: 'premier-league', CL: 'champions-league' };
export const bbcUrl = (comp: string, day: string) =>
  `https://web-cdn.api.bbci.co.uk/wc-poll-data/container/sport-data-scores-fixtures?selectedEndDate=${day}&selectedStartDate=${day}&todayDate=${day}&urn=${encodeURIComponent(`urn:bbc:sportsdata:football:tournament:${BBC_TOURNAMENT[comp]}`)}&useSdApi=false`;

/** Every match in a BBC scores response. */
export const bbcEvents = (body: Json | null | undefined): Json[] =>
  (body?.eventGroups ?? []).flatMap((g: Json) => [...(g.events ?? []), ...(g.secondaryGroups ?? []).flatMap((s: Json) => s.events ?? [])]);

/** BBC's label → our clock: "28'", "45'+2'" (from "45'+2'" or "45+2'"), "HT"; null for anything else. */
export function bbcClockOf(e: Json | undefined): string | null {
  if (!e || e.status !== 'MidEvent') return null;
  const raw = String(e.periodLabel?.value ?? e.statusComment?.value ?? '').trim();
  if (/^(HT|half[ -]?time)$/i.test(raw)) return 'HT';
  const m = raw.match(/^(\d{1,3})'?(?:\s*\+\s*(\d{1,2})'?)?$/);
  if (!m || (!raw.includes("'") && !m[2])) return null;
  return m[2] ? `${m[1]}'+${m[2]}'` : `${m[1]}'`;
}

/** Our match id → BBC's clock, for every BBC match we can pin to exactly one of ours. */
export function bbcClocksFor(events: Json[], ours: ClockMatch[]): Map<number, string | null> {
  const out = new Map<number, string | null>();
  for (const e of events ?? []) {
    const at = Date.parse(e.startDateTime ?? e.date?.iso ?? '');
    const names = (t: Json | undefined) => [t?.fullName, t?.shortName].filter(Boolean) as string[];
    const hits = ours.filter((m) => Math.abs(Date.parse(m.kickoff) - at) <= 60_000 && sameClub(m.home, names(e.home)) && sameClub(m.away, names(e.away)));
    if (hits.length === 1) out.set(hits[0].id, bbcClockOf(e));
  }
  return out;
}
