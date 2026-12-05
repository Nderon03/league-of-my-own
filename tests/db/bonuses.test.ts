import { as, db, errorOf, finish, match, sql, team, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

async function group(host: string, members: string[]) {
  const g = (await as(host, () => sql(`select * from create_group('Bonus FC')`))).rows[0];
  for (const m of members) await as(m, () => sql('select join_group($1)', [g.invite_code]));
  return g.id as string;
}
const predict = (u: string, m: number, h: number, a: number) => as(u, () => sql('select submit_prediction($1, $2, $3)', [m, h, a]));
const bonuses = async (u: string, g: string, m: number) =>
  (await as(u, () => sql('select user_id, base, rarity, derby, club, upset, half_time from pick_bonuses($1, $2) where match_id = $3', ['PL', g, m]))).rows;

describe('bonus points', () => {
  it('upset and rarity helpers', async () => {
    const { rows: [r] } = await sql(`select upset_points(1,0,15,2) big, upset_points(0,1,3,9) mid, upset_points(2,0,5,3) none,
      upset_points(1,1,2,14) draw, upset_points(1,0,null,3) unknown,
      rarity_points(1,6) r1, rarity_points(2,6) r2, rarity_points(2,5) r3, rarity_points(3,6) half, rarity_points(1,2) few`);
    expect(r).toEqual({ big: 3, mid: 1, none: 0, draw: 1, unknown: 0, r1: 3, r2: 2, r3: 1, half: 0, few: 0 });
  });

  it('rarity is worked out within the group; derby, club and upset stack on a right result', async () => {
    const [h, a] = [await team('Northside'), await team('Southside')];
    await sql('insert into derbies values ($1, $2, $3)', [Math.min(h, a), Math.max(h, a), 'Test derby']);
    const m = await match(h, a, 30);
    await sql('update matches set home_rank = 14, away_rank = 3 where id = $1', [m]);
    const [u1, u2, u3, u4, u5] = [await user('b1'), await user('b2'), await user('b3'), await user('b4'), await user('b5')];
    const g = await group(u1, [u2, u3, u4, u5]);
    await as(u1, () => sql('update profiles set fav_team = $1 where id = auth.uid()', [h]));
    await sql(`update club_choices set from_at = now() - interval '1 day' where user_id = $1`, [u1]); // chosen well before kick-off
    await predict(u1, m, 2, 1); // home win, exact
    for (const u of [u2, u3, u4]) await predict(u, m, 0, 2); // away win
    await predict(u5, m, 1, 1);
    await finish(m, 2, 1);
    const rows = await bonuses(u1, g, m);
    const me = rows.find((r) => r.user_id === u1)!;
    // 1 of 5 called it: rarity 3; derby doubles the 5; club doubles it again; 14th beat 3rd: upset 2
    expect(me).toMatchObject({ base: 5, rarity: 3, derby: 5, club: 5, upset: 2, half_time: 0 });
    expect(rows.find((r) => r.user_id === u2)).toMatchObject({ base: 0, rarity: 0, derby: 0, club: 0, upset: 0 });
    const table = (await as(u1, () => sql('select user_id, points::int, bonus_points::int from leaderboard($1, $2)', ['PL', g]))).rows;
    expect(table[0]).toEqual({ user_id: u1, points: 20, bonus_points: 15 });
  });

  it('a club picked after kick-off does not count, and the club changes once a month at most', async () => {
    const [h, a, z] = [await team('Clubbers'), await team('Visitors'), await team('Third')];
    const u = await user('club1');
    const m = await match(h, a, -10);
    await as(u, () => sql('update profiles set fav_team = $1 where id = auth.uid()', [z]));
    await as(u, () => sql('update profiles set fav_team = $1 where id = auth.uid()', [h]));
    expect((await as(u, () => sql('select team_id from my_club()'))).rows[0].team_id).toBe(z);
    expect((await sql('select club_at($1, now()) t', [u])).rows[0].t).toBe(z);
    expect((await sql('select club_at($1, (select kickoff from matches where id = $2)) t', [u, m])).rows[0].t).toBe(null);
  });

  it('half-time calls: open only in the break, 2 points for the right second half', async () => {
    const [h, a] = [await team('Halfers'), await team('Breakers')];
    const m = await match(h, a, 30);
    const [u, v] = [await user('ht1'), await user('ht2')];
    const g = await group(u, [v]);
    expect(await errorOf(as(u, () => sql(`select make_live_call($1, 'away')`, [m])))).toMatch(/call_closed/);
    await sql(`update matches set kickoff = now() - interval '48 minutes', status = 'PAUSED', live_home = 1, live_away = 0 where id = $1`, [m]);
    await as(u, () => sql(`select make_live_call($1, 'away')`, [m]));
    await as(v, () => sql(`select make_live_call($1, 'home')`, [m]));
    expect(await errorOf(as(u, () => sql(`select make_live_call($1, 'sideways')`, [m])))).toMatch(/invalid_call/);
    await sql(`update matches set kickoff = now() - interval '61 minutes' where id = $1`, [m]);
    expect(await errorOf(as(u, () => sql(`select make_live_call($1, 'level')`, [m])))).toMatch(/call_closed/);
    await finish(m, 1, 2);
    await sql('update matches set ht_home = 1, ht_away = 0 where id = $1', [m]);
    const rows = await bonuses(u, g, m);
    expect(rows.find((r) => r.user_id === u)).toMatchObject({ half_time: 2, base: 0 });
    expect(rows.find((r) => r.user_id === v)).toMatchObject({ half_time: 0 });
    expect(await errorOf(as(u, () => sql(`insert into live_calls (user_id, match_id, call) values ($1, $2, 'home')`, [u, m])))).toMatch(/permission denied/);
  });

  it('one bold call per round, before kick-off, on a match you predicted', async () => {
    const [a, b, c, d] = [await team('Bold A'), await team('Bold B'), await team('Bold C'), await team('Bold D')];
    const m1 = await match(a, b, 30, 'PL', 7);
    const m2 = await match(c, d, 60, 'PL', 7);
    const u = await user('bold1');
    expect(await errorOf(as(u, () => sql('select set_bold($1, true)', [m1])))).toMatch(/no_prediction/);
    await predict(u, m1, 1, 0);
    await predict(u, m2, 0, 3);
    await as(u, () => sql('select set_bold($1, true)', [m1]));
    await as(u, () => sql('select set_bold($1, true)', [m2]));
    expect((await sql('select match_id from predictions where user_id = $1 and bold', [u])).rows).toEqual([{ match_id: m2 }]);
    await as(u, () => sql('select set_bold($1, true)', [m1]));
    await sql(`update matches set kickoff = now() - interval '1 minute' where id = $1`, [m1]);
    expect(await errorOf(as(u, () => sql('select set_bold($1, true)', [m2])))).toMatch(/bold_used/);
    expect(await errorOf(as(u, () => sql('select set_bold($1, false)', [m1])))).toMatch(/locked/);
  });
});
