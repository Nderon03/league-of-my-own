import { as, db, errorOf, finish, match, sql, team, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('score predictions', () => {
  it('3 points for the right result, 5 for the exact score, nothing otherwise', async () => {
    const { rows } = await sql(`select match_points(2,1,2,1) exact, match_points(3,1,2,0) result, match_points(1,1,0,0) draw,
                                       match_points(0,1,2,1) wrong, match_points(1,0,null,null) unplayed`);
    expect(rows[0]).toEqual({ exact: 5, result: 3, draw: 3, wrong: 0, unplayed: 0 });
  });

  it('predict, change your mind, then the match locks at kick-off', async () => {
    const [a, b] = [await team('Arsenal'), await team('Brentford')];
    const m = await match(a, b, 30);
    const u = await user('p1');
    await as(u, () => sql('select submit_prediction($1, 2, 0)', [m]));
    await as(u, () => sql('select submit_prediction($1, 3, 1)', [m]));
    expect((await sql('select home, away from predictions where user_id = $1', [u])).rows).toEqual([{ home: 3, away: 1 }]);
    await sql(`update matches set kickoff = now() - interval '1 minute' where id = $1`, [m]);
    expect(await errorOf(as(u, () => sql('select submit_prediction($1, 1, 1)', [m])))).toMatch(/locked/);
    expect(await errorOf(as(u, () => sql('select clear_prediction($1)', [m])))).toMatch(/locked/);
  });

  it('rejects silly scores and nobody can write predictions directly', async () => {
    const m = await match(await team('Chelsea'), await team('Fulham'), 30);
    const u = await user('p2');
    expect(await errorOf(as(u, () => sql('select submit_prediction($1, 21, 0)', [m])))).toMatch(/invalid_score/);
    expect(await errorOf(as(u, () => sql('insert into predictions (user_id, match_id, home, away) values ($1, $2, 1, 0)', [u, m])))).toMatch(/permission denied/);
  });

  it("other people's predictions stay hidden until kick-off", async () => {
    const m = await match(await team('Everton'), await team('Leeds'), 30);
    const [me, them] = [await user('p3'), await user('p4')];
    await as(them, () => sql('select submit_prediction($1, 1, 0)', [m]));
    expect((await as(me, () => sql('select * from predictions where match_id = $1', [m]))).rows).toHaveLength(0);
    expect((await as(me, () => sql('select * from prediction_split($1)', [m]))).rows[0].total).toBe('0');
    await sql(`update matches set kickoff = now() - interval '1 minute' where id = $1`, [m]);
    expect((await as(me, () => sql('select * from predictions where match_id = $1', [m]))).rows).toHaveLength(1);
    expect((await as(me, () => sql('select * from prediction_split($1)', [m]))).rows[0]).toMatchObject({ home_wins: '1', total: '1' });
  });

  it('the table counts finished matches only, ranked by points then exact scores', async () => {
    const [h, a] = [await team('Home FC'), await team('Away FC')];
    const m1 = await match(h, a, 30, 'PL', 9);
    const m2 = await match(a, h, 30, 'PL', 9);
    const m3 = await match(h, a, 30, 'PL', 10);
    const [x, y] = [await user('p5', { display_name: 'Xavi' }), await user('p6', { display_name: 'Yaya' })];
    for (const [u, p] of [[x, [2, 1, 0, 1, 1, 1]], [y, [1, 0, 1, 1, 1, 1]]] as const) {
      await as(u, () => sql('select submit_prediction($1, $2, $3)', [m1, p[0], p[1]]));
      await as(u, () => sql('select submit_prediction($1, $2, $3)', [m2, p[2], p[3]]));
      await as(u, () => sql('select submit_prediction($1, $2, $3)', [m3, p[4], p[5]]));
    }
    await finish(m1, 2, 1); // x exact (5), y result (3)
    await finish(m2, 1, 1); // x wrong (0), y exact (5)
    // m3 not played yet: counts for nobody
    const { rows } = await as(x, () => sql(`select * from leaderboard('PL', null, 9) where user_id in ($1, $2)`, [x, y]));
    expect(rows.map((r) => [r.display_name, Number(r.points), Number(r.exact)])).toEqual([['Yaya', 8, 1], ['Xavi', 5, 1]]);
    const all = await as(x, () => sql(`select * from leaderboard('PL') where user_id = $1`, [x]));
    expect(Number(all.rows[0].predicted)).toBe(2);
  });
});
