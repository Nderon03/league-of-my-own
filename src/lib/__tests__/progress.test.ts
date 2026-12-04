import { headToHead, levelFor, LEVELS, matchPoints, matchXp, totalXp, type Scored } from '../progress';

const s = (ph: number, pa: number, h: number, a: number, matchday = 1, comp = 'PL'): Scored =>
  ({ match_id: Math.random(), competition_id: comp, season: 2026, matchday, kickoff: `2026-09-${String(matchday).padStart(2, '0')}T15:00:00Z`, ph, pa, h, a });

describe('match points', () => {
  it('gives 5 for the exact score, 3 for the result, 0 otherwise', () => {
    expect(matchPoints(2, 1, 2, 1)).toBe(5);
    expect(matchPoints(3, 0, 1, 0)).toBe(3);
    expect(matchPoints(1, 1, 2, 2)).toBe(3);
    expect(matchPoints(0, 0, 0, 0)).toBe(5);
    expect(matchPoints(1, 0, 0, 1)).toBe(0);
    expect(matchPoints(1, 1, 1, 0)).toBe(0);
  });
});

describe('XP and levels', () => {
  it('pays for turning up, points and exact scores', () => {
    expect(matchXp(s(1, 0, 0, 2))).toBe(4);
    expect(matchXp(s(2, 0, 1, 0))).toBe(10);
    expect(matchXp(s(1, 0, 1, 0))).toBe(20);
    expect(totalXp([s(1, 0, 0, 2), s(1, 0, 1, 0)])).toBe(24);
  });
  it('climbs the ladder and keeps going after Legend', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: 'Sunday League', border: 'none' });
    expect(levelFor(LEVELS[1].xp).level).toBe(2);
    expect(levelFor(LEVELS[1].xp - 1).level).toBe(1);
    const legend = levelFor(LEVELS[9].xp + 1300);
    expect(legend).toMatchObject({ level: 10, legendLaps: 1, border: 'diamond' });
    expect(legend.progress).toBeGreaterThanOrEqual(0);
    expect(legend.progress).toBeLessThan(1);
  });
});

describe('head to head', () => {
  it('compares matchdays you both played', () => {
    const me = [s(1, 0, 1, 0, 1), s(0, 0, 2, 1, 2), s(1, 1, 1, 1, 3)];
    const them = [s(2, 0, 1, 0, 1), s(2, 1, 2, 1, 2)];
    expect(headToHead(me, them)).toEqual({ matchdays: 2, mine: 1, theirs: 1, tied: 0 });
  });
});
