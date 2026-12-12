/**
 * Matchdays: grouping fixtures into rounds, working out which one is "now", whether a match is
 * still open to predict, and how you did. Pure; see __tests__/matchday.test.ts.
 */
import type { Match, Prediction } from './types';
import type { Bonus } from './bonusRules';
import { matchPoints } from './progress';

export interface Round { key: string; label: string; short: string; matchday: number | null; matches: Match[]; first: number; last: number }

const STAGES: Record<string, [string, string]> = {
  PLAYOFFS: ['Knockout play-offs', 'PO'],
  LAST_16: ['Round of 16', 'R16'],
  QUARTER_FINALS: ['Quarter-finals', 'QF'],
  SEMI_FINALS: ['Semi-finals', 'SF'],
  THIRD_PLACE: ['Third place', '3rd'],
  FINAL: ['The Final', 'F'],
};
const STAGE_ORDER = ['REGULAR_SEASON', 'LEAGUE_STAGE', 'PLAYOFFS', 'LAST_16', 'QUARTER_FINALS', 'SEMI_FINALS', 'THIRD_PLACE', 'FINAL'];

/** League matchdays by number; knockout rounds by stage (both legs together). */
export function roundsOf(matches: Match[]): Round[] {
  const map = new Map<string, Match[]>();
  for (const m of matches) {
    const league = m.stage === 'REGULAR_SEASON' || m.stage === 'LEAGUE_STAGE';
    const key = league ? `MD${m.matchday ?? 0}` : m.stage;
    map.set(key, [...(map.get(key) ?? []), m]);
  }
  return [...map.entries()]
    .map(([key, ms]) => {
      const sorted = [...ms].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.id - b.id);
      const st = STAGES[key];
      const md = key.startsWith('MD') ? Number(key.slice(2)) : null;
      return {
        key, matches: sorted, matchday: md,
        label: st ? st[0] : `Matchday ${md}`, short: st ? st[1] : `MD${md}`,
        first: Date.parse(sorted[0].kickoff), last: Date.parse(sorted[sorted.length - 1].kickoff),
      };
    })
    .sort((a, b) => STAGE_ORDER.indexOf(a.matches[0].stage) - STAGE_ORDER.indexOf(b.matches[0].stage) || (a.matchday ?? 0) - (b.matchday ?? 0) || a.first - b.first);
}

const FULL_TIME_MS = 2.5 * 3_600_000;

/**
 * The round to open on: one with a match on now, else the next one with anything left to play,
 * else the last. A round stays "now" until a few hours after its last kick-off, so you see the
 * results come in.
 */
export function currentRoundIndex(rounds: Round[], now: number): number {
  if (!rounds.length) return 0;
  const live = rounds.findIndex((r) => r.matches.some((m) => isLive(m, now)));
  if (live >= 0) return live;
  const next = rounds.findIndex((r) => r.last + FULL_TIME_MS > now && r.matches.some((m) => !isFinished(m)));
  if (next >= 0) return next;
  const after = rounds.findIndex((r) => r.first > now);
  return after >= 0 ? after : rounds.length - 1;
}

export const OPEN_STATUSES = ['SCHEDULED', 'TIMED', 'POSTPONED'];
export const isFinished = (m: Match) => m.status === 'FINISHED' && m.home_goals !== null && m.away_goals !== null;
/** You can still predict it: not kicked off, both teams known. */
export const isOpen = (m: Match, now: number) =>
  OPEN_STATUSES.includes(m.status) && Date.parse(m.kickoff) > now && m.home_team_id !== null && m.away_team_id !== null;
/** On now (or kicked off and waiting for the result). */
export const isLive = (m: Match, now: number) =>
  ['IN_PLAY', 'PAUSED', 'LIVE'].includes(m.status) || (!isFinished(m) && Date.parse(m.kickoff) <= now && now - Date.parse(m.kickoff) < FULL_TIME_MS && !['POSTPONED', 'CANCELLED', 'SUSPENDED'].includes(m.status));

/** The real clock while it's on, only if it was read in the last 3 minutes; never a guess. */
export const liveClock = (m: Match, now: number): string | null =>
  m.live_clock && m.live_clock_at && now - Date.parse(m.live_clock_at) < 3 * 60_000 ? m.live_clock : null;

export type MatchState = 'open' | 'live' | 'final' | 'locked' | 'off';
export function stateOf(m: Match, now: number): MatchState {
  if (isFinished(m)) return 'final';
  if (['CANCELLED', 'AWARDED'].includes(m.status)) return 'off';
  if (isOpen(m, now)) return 'open';
  if (isLive(m, now)) return 'live';
  return 'locked';
}

/** Your points for a match: null until it's final (or if you didn't predict it). */
export const pointsFor = (m: Match, p: Pick<Prediction, 'home' | 'away'> | undefined) =>
  p && isFinished(m) ? matchPoints(p.home, p.away, m.home_goals!, m.away_goals!) : null;

export interface RoundSummary {
  total: number; open: number; predicted: number; openUnpredicted: number; points: number; exact: number; results: number; settled: number; nextKickoff: number | null;
  /** games on now that you called, and what they'd add if they all ended as they stand (not banked) */
  liveCalled: number; livePoints: number;
}
export function summarise(round: Round, preds: Map<number, Prediction>, now: number): RoundSummary {
  const s: RoundSummary = { total: round.matches.length, open: 0, predicted: 0, openUnpredicted: 0, points: 0, exact: 0, results: 0, settled: 0, nextKickoff: null, liveCalled: 0, livePoints: 0 };
  for (const m of round.matches) {
    const p = preds.get(m.id);
    if (p) s.predicted++;
    if (isOpen(m, now)) {
      s.open++;
      if (!p) s.openUnpredicted++;
      const k = Date.parse(m.kickoff);
      if (s.nextKickoff === null || k < s.nextKickoff) s.nextKickoff = k;
    }
    const pts = pointsFor(m, p);
    const lp = stateOf(m, now) === 'live' ? livePoints(m, p) : null;
    if (lp !== null) { s.liveCalled++; s.livePoints += lp; }
    if (isFinished(m)) s.settled++;
    if (pts !== null) {
      s.points += pts;
      if (pts === 5) s.exact++;
      if (pts > 0) s.results++;
    }
  }
  return s;
}

/** Matches grouped by local day, for the headers between cards ("Saturday 12 December"). */
export function byDay(matches: Match[]): { day: string; matches: Match[] }[] {
  const out: { day: string; matches: Match[] }[] = [];
  for (const m of matches) {
    const day = new Date(m.kickoff).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    const last = out[out.length - 1];
    if (last?.day === day) last.matches.push(m);
    else out.push({ day, matches: [m] });
  }
  return out;
}

/** "in 2d 4h", "in 3h 20m", "in 12m" */
export function countdown(ms: number): string {
  if (ms <= 0) return 'now';
  const m = Math.floor(ms / 60_000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}

/** Games you haven't called that kick off soon (default: within 3 hours): the first kick-off and how many. */
export function dueSoon(round: Round, preds: Map<number, Pick<Prediction, 'home' | 'away'>>, now: number, within = 3 * 3_600_000): { count: number; first: number } | null {
  const due = round.matches.filter((m) => isOpen(m, now) && !preds.has(m.id) && Date.parse(m.kickoff) - now <= within).map((m) => Date.parse(m.kickoff));
  return due.length ? { count: due.length, first: Math.min(...due) } : null;
}

/** A day is folded away once every game on it is over, unless the whole round is (then show it all). */
export const foldable = (day: Match[], round: Match[]) => day.every(isFinished) && !round.every(isFinished);

/**
 * The round to open on: one with a game on now, else the first from this week on with a game you
 * haven't called yet, else this week.
 */
export function startRoundIndex(rounds: Round[], _preds: Map<number, unknown> | undefined, now: number): number {
  // always the current matchday (not the next one, even once you've called every game)
  return currentRoundIndex(rounds, now);
}

/** Points as it stands while a game's on (null if you didn't call it or there's no live score). */
export function livePoints(m: Match, p: Pick<Prediction, 'home' | 'away'> | undefined): number | null {
  if (!p || m.live_home == null || m.live_away == null) return null;
  return matchPoints(p.home, p.away, m.live_home, m.live_away);
}

/** "LIVE 68'", "HALF TIME", "DELAYED"; plain "LIVE" with no fresh reading. */
export const liveLabel = (clock: string | null) =>
  !clock ? 'LIVE' : clock === 'HT' ? 'HALF TIME' : /^\d/.test(clock) ? `LIVE ${clock}` : /^delay/i.test(clock) ? 'DELAYED' : clock.toUpperCase();

const ROUND_OFF = ['POSTPONED', 'CANCELLED', 'AWARDED', 'SUSPENDED'];
/** The latest round that's all played (finished within 3 days) and that you called. */
export function doneRound(rounds: Round[], preds: Map<number, Pick<Prediction, 'home' | 'away'>> | undefined, now: number): Round | null {
  for (const r of [...rounds].reverse()) {
    const played = r.matches.filter(isFinished);
    if (!played.length || !r.matches.every((m) => isFinished(m) || ROUND_OFF.includes(m.status))) continue;
    const last = Math.max(...played.map((m) => Date.parse(m.kickoff)));
    if (now - last > 3 * 86_400_000) return null;
    if (played.some((m) => preds?.has(m.id))) return r;
  }
  return null;
}

export type Verdict = 'exact' | 'result' | 'wrong';
export interface RunRow { match: Match; pred: Prediction; verdict: Verdict; base: number; bonus: number; total: number; bonusParts: { label: string; pts: number }[] }

/**
 * The reveal's run-through: every finished match you called in the round, in kick-off order, with
 * green (exact score), orange (right result) or red (wrong), its points and the bonuses on top
 * (from the server's numbers when it has them).
 */
export function runThrough(round: Round, preds: Map<number, Prediction>, bonuses?: Map<number, Bonus>): { rows: RunRow[]; total: number } {
  const rows: RunRow[] = [];
  for (const m of round.matches) {
    const pred = preds.get(m.id);
    const base = pointsFor(m, pred);
    if (!pred || base === null) continue;
    const b = bonuses?.get(m.id);
    const bonusParts = b ? [
      { label: 'Your club ×2', pts: b.club }, { label: 'Derby ×2', pts: b.derby }, { label: 'Rarity', pts: b.rarity }, { label: 'Underdog', pts: b.upset },
    ].filter((x) => x.pts) : [];
    const bonus = bonusParts.reduce((n, x) => n + x.pts, 0);
    rows.push({ match: m, pred, verdict: base === 5 ? 'exact' : base > 0 ? 'result' : 'wrong', base, bonus, total: base + bonus, bonusParts });
  }
  return { rows, total: rows.reduce((n, r) => n + r.total, 0) };
}
