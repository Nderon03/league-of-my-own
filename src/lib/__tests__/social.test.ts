import { hash, pickRivals, seasonAwards, streakFor } from '../social';
import type { Scored } from '../progress';

const s = (ph: number, pa: number, h: number, a: number, matchday = 1, comp = 'PL'): Scored =>
  ({ match_id: Math.random(), competition_id: comp, season: 2026, matchday, kickoff: '2026-09-01T15:00:00Z', ph, pa, h, a });

describe('rivals', () => {
  it('is stable and never you', () => {
    const a = pickRivals('2026', 'me', ['x', 'y', 'me'], ['x', 'y', 'z', 'w']);
    expect(pickRivals('2026', 'me', ['x', 'y', 'me'], ['x', 'y', 'z', 'w'])).toEqual(a);
    expect(a.group).not.toBe('me');
    expect(['z', 'w']).toContain(a.world);
    expect(hash('a')).not.toBe(hash('b'));
  });
});

describe('streaks', () => {
  it('counts matchdays in a row, ignoring competitions you never play', () => {
    const finished = ['PL-2026-1', 'CL-2026-1', 'PL-2026-2', 'PL-2026-3', 'PL-2026-4'];
    const rows = [s(1, 0, 1, 0, 1), s(1, 0, 1, 0, 3), s(1, 0, 1, 0, 4)];
    expect(streakFor(rows, finished)).toEqual({ current: 2, best: 2 });
    expect(streakFor([], finished)).toEqual({ current: 0, best: 0 });
  });
});

describe('season awards', () => {
  it('names champions, the golden boot and the wooden spoon', () => {
    const rows = new Map([
      ['a', [s(2, 1, 2, 1), s(1, 1, 1, 1), s(3, 0, 1, 0)]],
      ['b', [s(1, 0, 2, 1), s(0, 0, 1, 1), s(0, 1, 1, 0)]],
      ['c', [s(0, 2, 2, 1), s(2, 0, 1, 1), s(0, 1, 1, 0)]],
    ]);
    const awards = seasonAwards(rows);
    expect(awards.find((x) => x.key === 'champion')!.winners).toEqual(['a']);
    expect(awards.find((x) => x.key === 'golden_boot')!.winners).toEqual(['a']);
    expect(awards.find((x) => x.key === 'spoon')!.winners).toEqual(['c']);
  });
  it('follows the table when given', () => {
    const rows = new Map([['a', [s(1, 0, 1, 0)]], ['b', [s(0, 1, 1, 0)]]]);
    expect(seasonAwards(rows, new Map([['a', 3], ['b', 20]])).find((x) => x.key === 'champion')!.winners).toEqual(['b']);
  });
});
