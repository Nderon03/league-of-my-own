/** The demo: real fixtures and results from the feed, made-up players, rules as in the database. */
import { ME, db, simulateMatchday } from '../store';
import { demoQuery, demoRpc, matchPoints } from '../server';

const get = (path: string) => demoQuery({ url: new URL(`https://x.supabase.co/rest/v1/${path}`), method: 'GET', headers: new Headers() }) as Promise<Record<string, unknown>[]>;

describe('demo data', () => {
  it('has both competitions, their clubs and a full Premier League fixture list', () => {
    expect(db.competitions.map((c) => c.id).sort()).toEqual(['CL', 'PL']);
    expect(db.team_competitions.filter((t) => t.competition_id === 'PL')).toHaveLength(20);
    expect(db.team_competitions.filter((t) => t.competition_id === 'CL')).toHaveLength(36);
    expect(db.matches.filter((m) => m.competition_id === 'PL')).toHaveLength(380);
  });
  it('only has results the feed gave: nothing in the future is finished', () => {
    const fin = db.matches.filter((m) => m.status === 'FINISHED');
    expect(fin.length).toBeGreaterThan(0);
    expect(fin.every((m) => m.home_goals != null && Date.parse(m.kickoff as string) < Date.now())).toBe(true);
  });
  it('scores 5 for exact, 3 for the result, 0 otherwise', () => {
    expect(matchPoints(2, 1, 2, 1)).toBe(5);
    expect(matchPoints(1, 0, 3, 1)).toBe(3);
    expect(matchPoints(1, 1, 2, 2)).toBe(3);
    expect(matchPoints(0, 1, 1, 0)).toBe(0);
  });
  it('hides other people’s predictions until kick-off, and locks at kick-off', async () => {
    const future = db.matches.find((m) => Date.parse(m.kickoff as string) > Date.now() + 86_400_000 && m.home_team_id)!;
    const rows = await get(`predictions?select=*&match_id=eq.${future.id}`);
    expect(rows.every((r) => r.user_id === ME)).toBe(true);
    const past = db.matches.find((m) => m.status === 'FINISHED')!;
    await expect(demoRpc('submit_prediction', { p_match: past.id, p_home: 1, p_away: 0 })).rejects.toThrow(/locked/);
    await demoRpc('submit_prediction', { p_match: future.id, p_home: 2, p_away: 2 });
    expect(db.predictions.find((p) => p.user_id === ME && p.match_id === future.id)).toMatchObject({ home: 2, away: 2 });
  });
  it('the table adds up match points', async () => {
    const rows = (await demoRpc('leaderboard', { p_competition: 'PL', p_group: null, p_matchday: null })) as { points: number; match_points: number }[];
    expect(rows.length).toBeGreaterThan(5);
    expect(rows.every((r) => r.points === r.match_points)).toBe(true);
    expect(rows[0].points).toBeGreaterThanOrEqual(rows[rows.length - 1].points);
  });
  it('TOP BINS: ten shots in order, scored by the server’s clock', async () => {
    const t = (await demoRpc('tb_today', {})) as { shots: { slot: number; state: string; difficulty: string }[] };
    expect(t.shots.map((s) => s.difficulty)).toEqual(['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard']);
    await expect(demoRpc('tb_kickoff', { p_slot: 2 })).rejects.toThrow(/out_of_order/);
    await demoRpc('tb_kickoff', { p_slot: 1 });
    const a = (await demoRpc('tb_answer', { p_slot: 1, p_choice: 0 })) as { correct: boolean; points: number; answer: number };
    expect(a.points).toBe(a.correct ? expect.any(Number) : 0);
    if (a.correct) expect(a.points).toBeGreaterThanOrEqual(100 + 90);
    await expect(demoRpc('tb_answer', { p_slot: 1, p_choice: 1 })).rejects.toThrow(/already_answered/);
  });
  it('"Simulate a matchday" plays out the next Premier League round', () => {
    const before = db.matches.filter((m) => m.status === 'FINISHED').length;
    expect(simulateMatchday()).toMatch(/Simulated matchday \d+/);
    expect(db.matches.filter((m) => m.status === 'FINISHED').length).toBeGreaterThan(before);
  });
});
