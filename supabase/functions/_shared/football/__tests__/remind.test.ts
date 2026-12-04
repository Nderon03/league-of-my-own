import { reminderMessage, reminderTargets } from '../remind';

const now = Date.parse('2026-12-05T14:00:00Z');
const m = (id: number, at: string, comp = 'PL') => ({ id, competition_id: comp, kickoff: at });

describe('reminderTargets', () => {
  const matches = [
    m(1, '2026-12-05T15:00:00Z'), m(2, '2026-12-05T15:00:00Z'), m(3, '2026-12-05T15:00:00Z'),
    m(4, '2026-12-05T17:30:00Z'), // more than an hour away
    m(5, '2026-12-05T13:30:00Z'), // already kicked off
    m(6, '2026-12-05T14:45:00Z', 'CL'),
  ];
  const players = [{ user_id: 'a', competition_id: 'PL' }, { user_id: 'b', competition_id: 'PL' }, { user_id: 'c', competition_id: 'PL' }, { user_id: 'c', competition_id: 'CL' }];

  it('nudges players with matches left in a slot within the hour', () => {
    const out = reminderTargets(matches, [
      { user_id: 'a', match_id: 1 }, { user_id: 'a', match_id: 2 }, { user_id: 'a', match_id: 3 }, // all done
      { user_id: 'b', match_id: 1 }, // two left
    ], players, now);
    expect(out).toEqual([
      { user: 'b', slot: 'PL@2026-12-05T15:00:00.000Z', left: 2, competition: 'PL' },
      { user: 'c', slot: 'PL@2026-12-05T15:00:00.000Z', left: 3, competition: 'PL' },
      { user: 'c', slot: 'CL@2026-12-05T14:45:00.000Z', left: 1, competition: 'CL' },
    ]);
  });

  it('leaves out people who never played that competition', () => {
    expect(reminderTargets([m(6, '2026-12-05T14:45:00Z', 'CL')], [], [{ user_id: 'a', competition_id: 'PL' }], now)).toEqual([]);
  });

  it('says it plainly, with no results in it', () => {
    expect(reminderMessage(1, 'PL')).toEqual({ title: 'Kick-off in 1 hour', body: '1 Premier League match still needs your score.' });
    expect(reminderMessage(3, 'CL').body).toBe('3 Champions League matches still need your score.');
  });
});
