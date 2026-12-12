import { doneRound, liveLabel, byDay, countdown, currentRoundIndex, isLive, isOpen, liveClock, pointsFor, roundsOf, runThrough, stateOf, summarise } from '../matchday';
import type { Match } from '../types';

const H = 3_600_000;
const base = Date.parse('2026-12-12T15:00:00Z');
let id = 0;
const m = (over: Partial<Match>): Match => ({
  id: ++id, competition_id: 'PL', season: 2026, matchday: 1, stage: 'REGULAR_SEASON', kickoff: new Date(base).toISOString(), status: 'TIMED',
  home_team_id: 1, away_team_id: 2, home_goals: null, away_goals: null, ...over,
});

describe('rounds', () => {
  it('groups league matchdays by number and knockouts by stage', () => {
    const rounds = roundsOf([
      m({ matchday: 2 }), m({ matchday: 1 }), m({ matchday: 1 }),
      m({ stage: 'LAST_16', matchday: 1, kickoff: '2027-03-01T20:00:00Z' }), m({ stage: 'LAST_16', matchday: 2, kickoff: '2027-03-08T20:00:00Z' }),
      m({ stage: 'FINAL', matchday: null, kickoff: '2027-05-29T19:00:00Z' }),
    ]);
    expect(rounds.map((r) => r.label)).toEqual(['Matchday 1', 'Matchday 2', 'Round of 16', 'The Final']);
    expect(rounds[2].matches).toHaveLength(2);
  });
  it('opens on the live round, else the next with something to play', () => {
    const done = m({ matchday: 1, kickoff: new Date(base - 72 * H).toISOString(), status: 'FINISHED', home_goals: 1, away_goals: 0 });
    const next = m({ matchday: 2, kickoff: new Date(base + 48 * H).toISOString() });
    const rounds = roundsOf([done, next]);
    expect(currentRoundIndex(rounds, base)).toBe(1);
    const live = m({ matchday: 1, kickoff: new Date(base - H).toISOString(), status: 'IN_PLAY' });
    expect(currentRoundIndex(roundsOf([live, next]), base)).toBe(0);
    expect(currentRoundIndex(roundsOf([done]), base)).toBe(0);
  });
});

describe('match state', () => {
  it('is open before kick-off with both teams known', () => {
    expect(isOpen(m({ kickoff: new Date(base + H).toISOString() }), base)).toBe(true);
    expect(isOpen(m({ kickoff: new Date(base - 1).toISOString() }), base)).toBe(false);
    expect(isOpen(m({ kickoff: new Date(base + H).toISOString(), away_team_id: null }), base)).toBe(false);
  });
  it('is live once kicked off until the result', () => {
    expect(isLive(m({ kickoff: new Date(base - H).toISOString() }), base)).toBe(true);
    expect(stateOf(m({ kickoff: new Date(base - H).toISOString(), status: 'FINISHED', home_goals: 2, away_goals: 2 }), base)).toBe('final');
    expect(stateOf(m({ status: 'CANCELLED' }), base)).toBe('off');
  });
  it('scores only finished matches', () => {
    const fin = m({ status: 'FINISHED', home_goals: 2, away_goals: 1 });
    expect(pointsFor(fin, { home: 2, away: 1 })).toBe(5);
    expect(pointsFor(fin, { home: 1, away: 0 })).toBe(3);
    expect(pointsFor(fin, undefined)).toBeNull();
    expect(pointsFor(m({}), { home: 1, away: 0 })).toBeNull();
  });
});

describe('summary', () => {
  it('counts predictions, points and what is still to do', () => {
    const a = m({ matchday: 5, status: 'FINISHED', home_goals: 1, away_goals: 1, kickoff: new Date(base - 5 * H).toISOString() });
    const b = m({ matchday: 5, kickoff: new Date(base + 2 * H).toISOString() });
    const c = m({ matchday: 5, kickoff: new Date(base + 3 * H).toISOString() });
    const preds = new Map([[a.id, { user_id: 'u', match_id: a.id, home: 1, away: 1, predicted_at: '' }], [b.id, { user_id: 'u', match_id: b.id, home: 0, away: 0, predicted_at: '' }]]);
    const s = summarise(roundsOf([a, b, c])[0], preds, base);
    expect(s).toMatchObject({ total: 3, open: 2, predicted: 2, openUnpredicted: 1, points: 5, exact: 1, results: 1, settled: 1, nextKickoff: base + 2 * H });
  });
  it('adds up what the games on now would give if they ended now, kept apart from banked points', () => {
    const fin = m({ matchday: 6, status: 'FINISHED', home_goals: 2, away_goals: 0, kickoff: new Date(base - 5 * H).toISOString() });
    const on1 = m({ matchday: 6, status: 'IN_PLAY', live_home: 1, live_away: 0, kickoff: new Date(base - H).toISOString() } as Partial<Match>);
    const on2 = m({ matchday: 6, status: 'PAUSED', live_home: 0, live_away: 0, kickoff: new Date(base - H).toISOString() } as Partial<Match>);
    const uncalled = m({ matchday: 6, status: 'IN_PLAY', live_home: 3, live_away: 3, kickoff: new Date(base - H).toISOString() } as Partial<Match>);
    const p = (x: Match, home: number, away: number) => [x.id, { user_id: 'u', match_id: x.id, home, away, predicted_at: '' }] as const;
    const s = summarise(roundsOf([fin, on1, on2, uncalled])[0], new Map([p(fin, 2, 0), p(on1, 1, 0), p(on2, 2, 1)]), base);
    expect(s).toMatchObject({ points: 5, liveCalled: 2, livePoints: 5 });
  });
  it('groups by day and counts down', () => {
    expect(byDay([m({}), m({}), m({ kickoff: new Date(base + 30 * H).toISOString() })])).toHaveLength(2);
    expect(countdown(26 * H + 5 * 60_000)).toBe('1d 2h');
    expect(countdown(3 * H + 20 * 60_000)).toBe('3h 20m');
    expect(countdown(30_000)).toBe('1m');
  });
});

describe('due soon and folding', () => {
  const { dueSoon, foldable } = require('../matchday');
  const now = Date.parse('2026-12-05T10:00:00Z');
  const mk = (id: number, kickoff: string, status = 'TIMED', hg: number | null = null) => ({ id, kickoff, status, home_team_id: 1, away_team_id: 2, home_goals: hg, away_goals: hg, competition_id: 'PL', season: 2026, matchday: 14, stage: 'REGULAR_SEASON' });
  const round = { key: 'x', label: 'x', short: 'x', matches: [mk(1, '2026-12-05T12:30:00Z'), mk(2, '2026-12-05T15:00:00Z'), mk(3, '2026-12-04T20:00:00Z', 'FINISHED', 1)] };
  test('counts uncalled games within 3 hours', () => {
    expect(dueSoon(round, new Map(), now)).toEqual({ count: 1, first: Date.parse('2026-12-05T12:30:00Z') });
    expect(dueSoon(round, new Map([[1, { home: 1, away: 0 }]]), now)).toBeNull();
  });
  test('a finished day folds, unless the whole round is finished', () => {
    expect(foldable([round.matches[2]], round.matches)).toBe(true);
    expect(foldable([round.matches[0]], round.matches)).toBe(false);
    expect(foldable([round.matches[2]], [round.matches[2]])).toBe(false);
  });
});

describe('which round to open, and live points', () => {
  const { startRoundIndex, livePoints } = require('../matchday');
  const now = Date.parse('2026-12-05T10:00:00Z');
  const mk = (id: number, kickoff: string, status = 'TIMED', g: number | null = null) => ({ id, kickoff, status, home_team_id: 1, away_team_id: 2, home_goals: g, away_goals: g, competition_id: 'PL', season: 2026, matchday: 1, stage: 'REGULAR_SEASON' });
  const r = (key: string, ms: ReturnType<typeof mk>[]) => ({ key, label: key, short: key, matches: ms, first: Math.min(...ms.map((m) => Date.parse(m.kickoff))), last: Math.max(...ms.map((m) => Date.parse(m.kickoff))) });
  const rounds = [r('a', [mk(1, '2026-12-05T12:00:00Z')]), r('b', [mk(2, '2026-12-12T12:00:00Z')])];
  test('always the current matchday, even once every game in it is called', () => {
    expect(startRoundIndex(rounds, new Map(), now)).toBe(0);
    expect(startRoundIndex(rounds, new Map([[1, {}]]), now)).toBe(0);
    expect(startRoundIndex(rounds, new Map([[1, {}], [2, {}]]), now)).toBe(0);
    // once this week is over, the next one is current
    expect(startRoundIndex(rounds, new Map(), Date.parse('2026-12-08T10:00:00Z'))).toBe(1);
  });
  test('points as it stands', () => {
    const m = { ...mk(3, '2026-12-05T09:00:00Z', 'IN_PLAY'), live_home: 1, live_away: 0 };
    expect(livePoints(m, { home: 1, away: 0 })).toBe(5);
    expect(livePoints(m, { home: 2, away: 1 })).toBe(3);
    expect(livePoints({ ...m, live_home: null }, { home: 1, away: 0 })).toBeNull();
  });
});

describe('the live clock on the card', () => {
  const now = Date.parse('2026-12-05T13:40:00Z');
  const base = m({ kickoff: "2026-12-05T12:30:00Z", status: "IN_PLAY", live_home: 1, live_away: 1 });
  it('shows the real minute while it is fresh', () => {
    expect(liveClock({ ...base, live_clock: "68'", live_clock_at: '2026-12-05T13:39:30Z' }, now)).toBe("68'");
    expect(liveClock({ ...base, live_clock: 'HT', live_clock_at: '2026-12-05T13:38:00Z' }, now)).toBe('HT');
  });
  it('drops back to plain LIVE rather than show an old minute', () => {
    expect(liveClock({ ...base, live_clock: "68'", live_clock_at: '2026-12-05T13:35:00Z' }, now)).toBeNull();
    expect(liveClock(base, now)).toBeNull();
  });
});

describe('liveLabel', () => {
  it('reads like a scoreboard', () => {
    expect(liveLabel(null)).toBe('LIVE');
    expect(liveLabel("68'")).toBe("LIVE 68'");
    expect(liveLabel("45'+2'")).toBe("LIVE 45'+2'");
    expect(liveLabel('HT')).toBe('HALF TIME');
    expect(liveLabel('Delay')).toBe('DELAYED');
    expect(liveLabel('Susp')).toBe('SUSP');
  });
});

describe('doneRound', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const fin = (id: number, kickoff: string) => m({ id, kickoff, status: 'FINISHED', home_goals: 1, away_goals: 0, matchday: 14 });
  it('is the latest round that is all played, recent, and that you called', () => {
    const r = roundsOf([fin(1, '2026-12-05T15:00:00Z'), fin(2, '2026-12-06T16:30:00Z'), m({ id: 3, kickoff: '2026-12-06T19:00:00Z', status: 'POSTPONED', matchday: 14 })]);
    expect(doneRound(r, new Map([[2, { home: 1, away: 0 }]]), now)?.key).toBe('MD14');
    expect(doneRound(r, new Map(), now)).toBeNull();
    expect(doneRound(r, new Map([[2, { home: 1, away: 0 }]]), now + 5 * 86_400_000)).toBeNull();
  });
  it('waits while a match is still to play', () => {
    const r = roundsOf([fin(1, '2026-12-05T15:00:00Z'), m({ id: 2, kickoff: '2026-12-08T20:00:00Z', status: 'TIMED', matchday: 14 })]);
    expect(doneRound(r, new Map([[1, { home: 1, away: 0 }]]), now)).toBeNull();
  });
});

describe('the reveal run-through', () => {
  it('green for the exact score, orange for the right result, red for wrong; bonuses on top; a tally', () => {
    const f = (h: number, a: number, kick: number) => m({ matchday: 9, status: 'FINISHED', home_goals: h, away_goals: a, kickoff: new Date(base + kick * H).toISOString() });
    const exact = f(2, 1, 2); const result = f(3, 0, 1); const wrong = f(0, 0, 3); const notCalled = f(1, 1, 4);
    const open = m({ matchday: 9, kickoff: new Date(base + 48 * H).toISOString() });
    const [round] = roundsOf([exact, result, wrong, notCalled, open]);
    const p = (home: number, away: number) => ({ home, away }) as never;
    const preds = new Map([[exact.id, p(2, 1)], [result.id, p(1, 0)], [wrong.id, p(1, 0)], [open.id, p(1, 1)]]);
    const bonuses = new Map([[result.id, { match_id: result.id, base: 3, rarity: 0, derby: 0, club: 3, upset: 2 }]]);
    const out = runThrough(round, preds, bonuses);
    expect(out.rows.map((r) => [r.match.id, r.verdict, r.base, r.bonus, r.total])).toEqual([
      [result.id, 'result', 3, 5, 8], [exact.id, 'exact', 5, 0, 5], [wrong.id, 'wrong', 0, 0, 0],
    ]);
    expect(out.rows[0].bonusParts).toEqual([{ label: 'Your club ×2', pts: 3 }, { label: 'Underdog', pts: 2 }]);
    expect(out.total).toBe(13);
  });
});
