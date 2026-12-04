import { recapNumbers } from '@/lib/recap';
import type { Scored } from '@/lib/progress';

const row = (i: number, md: number, ph: number, pa: number, h: number, a: number): Scored => ({
  match_id: i, competition_id: 'PL', season: 2026, matchday: md, kickoff: new Date(Date.UTC(2026, 7, i)).toISOString(), ph, pa, h, a,
});

describe('recapNumbers', () => {
  it('adds up the season and finds the best bits', () => {
    const r = recapNumbers([
      row(1, 1, 2, 1, 2, 1), // exact
      row(2, 1, 1, 0, 3, 1), // result
      row(3, 2, 0, 0, 1, 0), // miss
      row(4, 2, 3, 2, 3, 2), // exact, 5 goals
      row(5, 3, 1, 1, 2, 2), // result
    ]);
    expect(r.points).toBe(5 + 3 + 0 + 5 + 3);
    expect(r.exact).toBe(2);
    expect(r.hitRate).toBeCloseTo(0.8);
    expect(r.matchdays).toBe(3);
    expect(r.bestMatchday).toEqual({ matchday: 1, points: 8 });
    expect(r.wildestExact).toEqual({ h: 3, a: 2, matchday: 2 });
    expect(r.bestRun).toBe(2);
  });
  it('copes with nothing yet', () => {
    const r = recapNumbers([]);
    expect(r).toMatchObject({ points: 0, exact: 0, hitRate: 0, matchdays: 0, bestMatchday: null, wildestExact: null, bestRun: 0 });
  });
});
