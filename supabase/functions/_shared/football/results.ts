/**
 * "Matchday 14 is done": when every match in a round is played (or off), each player who called
 * any of it gets one push with their points and where it left them in their groups. Only rounds
 * that finished in the last two days count, so turning this on never sends a backlog.
 * Pure; see __tests__/results.test.ts.
 */
import { moveLine, type Move } from './movement.ts';

export interface RoundMatch { id: number; matchday: number | null; stage: string; kickoff: string; status: string; home_goals: number | null; away_goals: number | null }
export interface DoneRound { key: string; label: string; ids: number[] }

const OFF = ['POSTPONED', 'CANCELLED', 'SUSPENDED', 'AWARDED'];
const final = (m: RoundMatch) => m.status === 'FINISHED' && m.home_goals !== null && m.away_goals !== null;

/** 5 for the exact score, 3 for the right result, otherwise 0 (as lomo.match_points). */
export function matchPoints(ph: number, pa: number, h: number, a: number): number {
  if (ph === h && pa === a) return 5;
  return Math.sign(ph - pa) === Math.sign(h - a) ? 3 : 0;
}

export function roundLabel(stage: string, matchday: number | null): string {
  if (matchday !== null && (stage === 'REGULAR_SEASON' || stage === 'LEAGUE_STAGE')) return `Matchday ${matchday}`;
  const s = stage.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Rounds where nothing's left to play and the last match finished within `windowMs` of now. */
export function doneRounds(matches: RoundMatch[], now: number, windowMs = 48 * 3_600_000): DoneRound[] {
  const by = new Map<string, RoundMatch[]>();
  for (const m of matches) {
    const k = `${m.stage}:${m.matchday ?? ''}`;
    by.set(k, [...(by.get(k) ?? []), m]);
  }
  const out: DoneRound[] = [];
  for (const [key, ms] of by) {
    const played = ms.filter(final);
    if (!played.length || !ms.every((m) => final(m) || OFF.includes(m.status))) continue;
    const last = Math.max(...played.map((m) => Date.parse(m.kickoff)));
    if (now - last > windowMs || last > now) continue;
    out.push({ key, label: roundLabel(ms[0].stage, ms[0].matchday), ids: played.map((m) => m.id) });
  }
  return out;
}

export function resultsMessage(label: string, points: number, exact: number, move: Move | null) {
  const line = moveLine(move);
  const ex = exact ? `${exact} exact score${exact === 1 ? '' : 's'}` : '';
  return {
    title: `${label} is done: ${points} pt${points === 1 ? '' : 's'}`,
    body: [ex ? `${ex}.` : '', line].filter(Boolean).join(' ') || 'See how the table looks now.',
  };
}
