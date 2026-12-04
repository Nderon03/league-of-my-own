/** The numbers and best moments for a season recap, from settled predictions. Pure; see __tests__/recap.test.ts. */
import { matchPoints, type Scored } from './progress';

export interface RecapNumbers {
  points: number; exact: number; hitRate: number; matchdays: number;
  bestMatchday: { matchday: number; points: number } | null;
  /** the exact score with the most goals in it */
  wildestExact: { h: number; a: number; matchday: number | null } | null;
  /** most results in a row with points */
  bestRun: number;
}

export function recapNumbers(rows: Scored[]): RecapNumbers {
  const sorted = [...rows].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  const pts = sorted.map((r) => matchPoints(r.ph, r.pa, r.h, r.a));
  const byMd = new Map<number, number>();
  sorted.forEach((r, i) => { if (r.matchday !== null) byMd.set(r.matchday, (byMd.get(r.matchday) ?? 0) + pts[i]); });
  let bestMatchday: RecapNumbers['bestMatchday'] = null;
  for (const [matchday, points] of byMd) if (points > 0 && (!bestMatchday || points > bestMatchday.points)) bestMatchday = { matchday, points };
  let wildestExact: RecapNumbers['wildestExact'] = null;
  sorted.forEach((r, i) => { if (pts[i] === 5 && (!wildestExact || r.h + r.a > wildestExact.h + wildestExact.a)) wildestExact = { h: r.h, a: r.a, matchday: r.matchday }; });
  let run = 0, bestRun = 0;
  for (const p of pts) { run = p > 0 ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
  return {
    points: pts.reduce((a, b) => a + b, 0),
    exact: pts.filter((p) => p === 5).length,
    hitRate: pts.length ? pts.filter((p) => p > 0).length / pts.length : 0,
    matchdays: byMd.size,
    bestMatchday, wildestExact, bestRun,
  };
}
