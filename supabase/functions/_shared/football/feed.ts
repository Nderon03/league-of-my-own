/**
 * football-data.org → LEAGUE OF MY OWN. Pure functions only (no fetching or writing), so every rule
 * is unit-tested: which score counts, when season predictions lock, who won what at the end.
 */
import { coloursFor } from './colours.ts';

// deno-lint-ignore no-explicit-any
type Json = Record<string, any>;
export const FOOTBALL_DATA = 'https://api.football-data.org/v4';
export const COMPETITIONS = ['PL', 'CL'] as const;
export type CompetitionId = (typeof COMPETITIONS)[number];

export interface TeamRow { id: number; name: string; short_name: string; tla: string | null; primary_color: string; secondary_color: string }
export interface PlayerRow { id: number; name: string; team_id: number; position: string | null; nationality: string | null }
export interface MatchRow {
  id: number; competition_id: CompetitionId; season: number; matchday: number | null; stage: string; kickoff: string; status: string;
  home_team_id: number | null; away_team_id: number | null; home_goals: number | null; away_goals: number | null;
  /** the score as it stands while it's on (never counts for points) */
  live_home: number | null; live_away: number | null;
  /** the half-time score, once the match is over (for half-time calls) */
  ht_home: number | null; ht_away: number | null;
}

/** Shorter, friendlier names than the feed's ("Brighton Hove" → "Brighton"). */
const NICE: Record<string, string> = {
  'Brighton Hove': 'Brighton', Nottingham: "Nott'm Forest", 'Man United': 'Man Utd', 'Barça': 'Barcelona', Atleti: 'Atlético',
  Shaktar: 'Shakhtar', 'PAE AEK': 'AEK Athens', 'Sl. Bratislava': 'Slovan Bratislava', 'Como 1907': 'Como', 'Sabah FK': 'Sabah',
};

export function teamRow(t: Json): TeamRow {
  const short = NICE[t.shortName] ?? t.shortName ?? t.name;
  const c = coloursFor(t.id, [t.name ?? '', t.shortName ?? ''], t.clubColors);
  return { id: t.id, name: t.name, short_name: short, tla: t.tla ?? null, primary_color: c.primary, secondary_color: c.secondary };
}

export const playerRows = (t: Json): PlayerRow[] =>
  (t.squad ?? []).map((p: Json) => ({ id: p.id, name: p.name, team_id: t.id, position: p.position ?? null, nationality: p.nationality ?? null }));

/**
 * The score that counts: after 90 minutes (plus stoppage time). Extra time and penalties never
 * count, so a knockout tie that goes to extra time is scored on the 90-minute result.
 */
export function ninetyMinutes(score: Json | undefined): { home: number | null; away: number | null } {
  if (!score) return { home: null, away: null };
  const s = score.duration && score.duration !== 'REGULAR' && score.regularTime ? score.regularTime : score.fullTime;
  return { home: s?.home ?? null, away: s?.away ?? null };
}

export function matchRow(m: Json, comp: CompetitionId, season: number): MatchRow {
  const g = ninetyMinutes(m.score);
  const finished = m.status === 'FINISHED';
  const on = m.status === 'IN_PLAY' || m.status === 'PAUSED';
  return {
    id: m.id, competition_id: comp, season, matchday: m.matchday ?? null, stage: m.stage ?? 'REGULAR_SEASON',
    kickoff: m.utcDate, status: m.status, home_team_id: m.homeTeam?.id ?? null, away_team_id: m.awayTeam?.id ?? null,
    // a live score isn't a result: only a finished match gets one
    home_goals: finished ? g.home : null, away_goals: finished ? g.away : null,
    live_home: on ? m.score?.fullTime?.home ?? 0 : null, live_away: on ? m.score?.fullTime?.away ?? 0 : null,
    ht_home: finished ? m.score?.halfTime?.home ?? null : null, ht_away: finished ? m.score?.halfTime?.away ?? null : null,
  };
}

/**
 * Season predictions lock at the first kick-off on a given day (New Year's Day this season), or at
 * the end of that day if nothing's on. Never moved once the old time has passed.
 */
export function lockTime(kickoffs: string[], day: string, current: string, now: number): string {
  if (Date.parse(current) <= now) return current;
  const first = kickoffs.filter((k) => k.slice(0, 10) === day).sort()[0];
  const at = first ?? `${day}T23:59:00Z`;
  return Date.parse(at) <= now ? current : new Date(at).toISOString();
}

// ── The end of the season ───────────────────────────────────────────────────────────────────
/** Everyone tied at the top of a list counts. */
const topBy = <T>(rows: T[], value: (r: T) => number, id: (r: T) => number): number[] => {
  const best = Math.max(0, ...rows.map(value));
  return best > 0 ? rows.filter((r) => value(r) === best).map(id) : [];
};

export const topScorers = (scorers: Json[]) => topBy(scorers, (s) => s.goals ?? 0, (s) => s.player.id);
export const topAssists = (scorers: Json[]) => topBy(scorers, (s) => s.assists ?? 0, (s) => s.player.id);

/** Is every match of the season played (or abandoned for good)? */
export const seasonOver = (matches: Json[]) =>
  matches.length > 0 && matches.every((m) => ['FINISHED', 'AWARDED', 'CANCELLED'].includes(m.status));

/** Premier League answers from the final table and the scorers list. */
export function plResults(standings: Json, scorers: Json[]): Record<string, number[]> {
  const table: Json[] = (standings.standings ?? []).find((s: Json) => s.type === 'TOTAL')?.table ?? [];
  const byPos = [...table].sort((a, b) => a.position - b.position);
  if (byPos.length < 20) return {};
  return {
    champion: [byPos[0].team.id],
    top_four: byPos.slice(0, 4).map((r) => r.team.id),
    relegated: byPos.slice(-3).map((r) => r.team.id),
    top_scorer: topScorers(scorers),
    top_assists: topAssists(scorers),
    // most clean sheets and most red cards aren't in the free feed: an admin confirms those
  };
}

/** Champions League answers from the final and the scorers list. */
export function clResults(matches: Json[], scorers: Json[]): Record<string, number[]> {
  const final = matches.find((m) => m.stage === 'FINAL' && m.status === 'FINISHED');
  if (!final) return {};
  const winner = final.score?.winner === 'HOME_TEAM' ? final.homeTeam.id : final.score?.winner === 'AWAY_TEAM' ? final.awayTeam.id : null;
  return {
    ...(winner ? { champion: [winner] } : {}),
    finalists: [final.homeTeam.id, final.awayTeam.id],
    top_scorer: topScorers(scorers),
    top_assists: topAssists(scorers),
  };
}

/** League positions from a standings response ({ "team id": position }); the overall table only. */
export function rankMap(standings: Json | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of (standings?.standings ?? []).filter((s: Json) => s.type === 'TOTAL').flatMap((s: Json) => s.table ?? [])) {
    if (t?.team?.id && t.position) out[String(t.team.id)] = t.position;
  }
  return out;
}
