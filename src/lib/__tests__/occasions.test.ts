import { occasionsFor } from '../occasions';
import { lookFor, lockedChoices, titleEarned, TITLES } from '../cosmetics';
import type { Scored } from '../progress';

const row = (o: Partial<Scored>): Scored => ({ match_id: 1, competition_id: 'PL', season: 2026, matchday: 18, kickoff: '2026-12-20T15:00:00Z', ph: 1, pa: 0, h: 1, a: 0, ...o });

test('real occasions only', () => {
  expect(occasionsFor([row({})])).toEqual([]);
  const got = occasionsFor([
    row({ kickoff: '2026-12-26T12:30:00Z' }), row({ kickoff: '2027-01-01T20:00:00Z' }), row({ matchday: 1 }), row({ matchday: 38 }),
    row({ competition_id: 'CL', matchday: null, stage: 'FINAL' }), row({ competition_id: 'CL', matchday: 1 }),
  ]).map((o) => o.key);
  expect(got).toEqual(['occ_opening_day', 'occ_boxing_day', 'occ_new_year', 'occ_final_day', 'occ_cl_final']);
});

test('limited items need the occasion, whatever your level', () => {
  const ch = { kit: 'final_day', card_pattern: 'boxing_day', card_effect: 'new_year', card_title: 'day_one' };
  const none = lookFor(ch, 10);
  expect([none.kit.key, none.pattern.key, none.effect.key, none.title]).toEqual(['royal', 'pitch', 'none', null]);
  const all = occasionsFor([row({ kickoff: '2026-12-26T12:30:00Z' }), row({ kickoff: '2027-01-01T20:00:00Z' }), row({ matchday: 1 }), row({ matchday: 38 })]);
  const got = lookFor(ch, 1, all);
  expect([got.kit.key, got.pattern.key, got.effect.key, got.title?.key]).toEqual(['final_day', 'boxing_day', 'new_year', 'day_one']);
  expect(lockedChoices(ch, 10, []).map((l) => l.why)).toEqual([
    'predicting on the Premier League’s final day', 'predicting a match on Boxing Day', 'predicting a match on New Year’s Day', 'predicting on the Premier League’s opening day',
  ]);
  expect(titleEarned(TITLES.find((t) => t.key === 'day_one')!, 10, [])).toBe(false);
});
