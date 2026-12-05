import { bonusLines, bonusTotal, derbyKey, liveCallOpen, secondHalf, upsetPoints, upsetPreview } from '../bonusRules';

describe('bonus rules (as the database works them out)', () => {
  it('upset points match lomo.upset_points', () => {
    expect([upsetPoints(1, 0, 15, 2), upsetPoints(0, 1, 3, 9), upsetPoints(2, 0, 5, 3), upsetPoints(1, 1, 2, 14), upsetPoints(1, 0, null, 3)]).toEqual([3, 1, 0, 1, 0]);
  });

  it('upset preview names the underdog and what it would be worth', () => {
    expect(upsetPreview(16, 2)).toEqual({ side: 'home', points: 3, draw: 1 });
    expect(upsetPreview(1, 6)).toEqual({ side: 'away', points: 1, draw: 0 });
    expect(upsetPreview(4, 6)).toBeNull();
    expect(upsetPreview(null, 6)).toBeNull();
  });

  it('derby keys ignore home and away', () => {
    expect(derbyKey(73, 57)).toBe(derbyKey(57, 73));
    expect(derbyKey(null, 57)).toBe('');
  });

  it('adds up and describes bonuses', () => {
    const b = { match_id: 1, base: 5, rarity: 3, derby: 5, club: 0, upset: 2, half_time: 2 };
    expect(bonusTotal(b)).toBe(12);
    expect(bonusLines(b)).toEqual(['+3 rarity', '+5 derby', '+2 upset', '+2 half-time call']);
    expect(bonusTotal(undefined)).toBe(0);
  });

  it('second half winner and the half-time window', () => {
    expect(secondHalf(1, 2, 1, 0)).toBe('away');
    expect(secondHalf(2, 2, 1, 1)).toBe('level');
    expect(secondHalf(2, 2, null, 1)).toBeNull();
    const k = Date.parse('2027-01-01T15:00:00Z');
    const m = { status: 'PAUSED', kickoff: '2027-01-01T15:00:00Z' };
    expect(liveCallOpen(m, k + 48 * 60_000)).toBe(true);
    expect(liveCallOpen(m, k + 60 * 60_000)).toBe(false);
    expect(liveCallOpen({ ...m, status: 'IN_PLAY' }, k + 48 * 60_000)).toBe(false);
  });
});
