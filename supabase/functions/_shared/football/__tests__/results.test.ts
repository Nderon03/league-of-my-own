import { doneRounds, matchPoints, resultsMessage, roundLabel, type RoundMatch } from '../results';

const H = 3_600_000;
const now = Date.parse('2026-12-06T20:00:00Z');
const m = (id: number, md: number | null, hoursAgo: number, status = 'FINISHED', stage = 'REGULAR_SEASON'): RoundMatch =>
  ({ id, matchday: md, stage, kickoff: new Date(now - hoursAgo * H).toISOString(), status, home_goals: status === 'FINISHED' ? 1 : null, away_goals: status === 'FINISHED' ? 0 : null });

describe('results pushes', () => {
  it('scores like the database', () => {
    expect([matchPoints(2, 1, 2, 1), matchPoints(1, 0, 3, 1), matchPoints(1, 1, 2, 2), matchPoints(0, 1, 1, 0)]).toEqual([5, 3, 3, 0]);
  });
  it('finds rounds just finished, not ones still on or long done', () => {
    const rounds = doneRounds([
      m(1, 14, 3), m(2, 14, 5), m(3, 14, 0, 'POSTPONED'), // done just now (one postponed)
      m(4, 15, 1), m(5, 15, -20, 'TIMED'), // still to play
      m(6, 13, 200), // done a week ago
      m(7, null, 10, 'FINISHED', 'QUARTER_FINALS'), m(8, null, 30, 'FINISHED', 'QUARTER_FINALS'),
    ], now);
    expect(rounds).toEqual([
      { key: 'REGULAR_SEASON:14', label: 'Matchday 14', ids: [1, 2] },
      { key: 'QUARTER_FINALS:', label: 'Quarter finals', ids: [7, 8] },
    ]);
    expect(roundLabel('LEAGUE_STAGE', 6)).toBe('Matchday 6');
  });
  it('writes the push', () => {
    expect(resultsMessage('Matchday 14', 17, 3, { group: 'Sunday League', from: 4, to: 2, size: 6 }))
      .toEqual({ title: 'Matchday 14 is done: 17 pts', body: '3 exact scores. You’re up to 2nd in Sunday League.' });
    expect(resultsMessage('Final', 1, 0, null)).toEqual({ title: 'Final is done: 1 pt', body: 'See how the table looks now.' });
  });
});
