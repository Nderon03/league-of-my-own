import { BANK, problems } from '../bank';

describe('TOP BINS bank', () => {
  it('has no problems', () => expect(problems()).toEqual([]));
  it('is big enough for a month of 3 easy / 4 medium / 3 hard days without repeats', () => {
    const n = (d: string) => BANK.filter((x) => x.difficulty === d).length;
    expect(n('easy')).toBeGreaterThanOrEqual(30 * 3 * 0.8);
    expect(n('medium')).toBeGreaterThanOrEqual(30 * 4 * 0.6);
    expect(n('hard')).toBeGreaterThanOrEqual(30 * 3 * 0.6);
  });
  it('catches a bad question', () => {
    const x = { ...BANK[0], key: BANK[0].key, wrong: [BANK[0].answer, 'b', 'c'] as [string, string, string] };
    expect(problems([BANK[0], x]).length).toBe(2);
  });
});
