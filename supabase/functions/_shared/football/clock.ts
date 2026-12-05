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

/** Our match id → its clock, for every ESPN event we can pin to exactly one of our matches. */
export function clocksFor(events: Json[], ours: ClockMatch[]): Map<number, string | null> {
  const out = new Map<number, string | null>();
  for (const e of events ?? []) {
    const comp = e?.competitions?.[0];
    const side = (h: string) => comp?.competitors?.find((t: Json) => t.homeAway === h)?.team ?? {};
    const home = side('home'), away = side('away');
    const names = (t: Json) => [t.displayName, t.shortDisplayName, t.name, t.abbreviation, t.location].filter(Boolean) as string[];
    const at = Date.parse(e.date ?? comp?.date ?? '');
    // same kick-off (ESPN rounds to the minute), same two clubs, the right way round
    const hits = ours.filter((m) => Math.abs(Date.parse(m.kickoff) - at) <= 60_000 && sameClub(m.home, names(home)) && sameClub(m.away, names(away)));
    if (hits.length === 1) out.set(hits[0].id, clockOf(e.status ?? comp?.status));
  }
  return out;
}
