import { badgesFor, bestRun } from '../badges';
import type { Scored } from '../progress';

let n = 0;
const s = (ph: number, pa: number, h: number, a: number, comp = 'PL', matchday = 1): Scored =>
  ({ match_id: ++n, competition_id: comp, season: 2026, matchday, kickoff: new Date(Date.UTC(2026, 8, 1) + n * 3_600_000).toISOString(), ph, pa, h, a });
const get = (rows: Scored[], key: string) => badgesFor(rows).find((b) => b.key === key)!;

describe('badges', () => {
  it('counts exact scores', () => {
    expect(get([s(2, 1, 2, 1)], 'sniper')).toMatchObject({ tier: 'Bronze', value: 1 });
    expect(get([s(2, 0, 2, 1)], 'sniper').tier).toBeNull();
  });
  it('finds the best run of results', () => {
    expect(bestRun([s(1, 0, 2, 0), s(1, 1, 0, 0), s(0, 1, 1, 0), s(2, 1, 3, 0), s(0, 2, 0, 1), s(1, 1, 2, 2)])).toBe(3);
  });
  it('rewards called draws, away upsets and goal-fests', () => {
    expect(get([s(1, 1, 0, 0)], 'draws').value).toBe(1);
    expect(get([s(0, 1, 0, 2)], 'upset').value).toBe(1);
    expect(get([s(0, 1, 0, 1)], 'upset').value).toBe(0);
    expect(get([s(3, 2, 3, 2)], 'goalfest').value).toBe(1);
  });
  it('counts Champions League results and matchdays played', () => {
    const rows = [s(1, 0, 1, 0, 'CL', 1), s(0, 1, 1, 0, 'CL', 2), s(1, 0, 2, 0, 'PL', 1)];
    expect(get(rows, 'europe').value).toBe(1);
    expect(get(rows, 'regular').value).toBe(3);
  });
});
