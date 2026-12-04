import { as, db, errorOf, player, sql, team, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('season predictions', () => {
  it('pick teams and players; a team moves rather than filling two top-four places', async () => {
    const [t1, t2] = [await team('Liverpool'), await team('Man City')];
    const striker = await player('Haaland Test', t2);
    const u = await user('s1');
    await as(u, () => sql(`select submit_season_pick('PL', 'top_four', 1, $1)`, [t1]));
    await as(u, () => sql(`select submit_season_pick('PL', 'top_four', 2, $1)`, [t2]));
    await as(u, () => sql(`select submit_season_pick('PL', 'top_four', 3, $1)`, [t1])); // moves Liverpool to slot 3
    const { rows } = await sql(`select slot, choice from season_picks where user_id = $1 and category = 'top_four' order by slot`, [u]);
    expect(rows).toEqual([{ slot: 2, choice: t2 }, { slot: 3, choice: t1 }]);
    await as(u, () => sql(`select submit_season_pick('PL', 'top_scorer', 1, $1)`, [striker]));
  });

  it('only keepers for clean sheets, only real teams, only real slots', async () => {
    const t = await team('Spurs');
    const [keeper, mid] = [await player('Keeper Test', t, 'Goalkeeper'), await player('Mid Test', t, 'Midfield')];
    const u = await user('s2');
    await as(u, () => sql(`select submit_season_pick('PL', 'golden_glove', 1, $1)`, [keeper]));
    expect(await errorOf(as(u, () => sql(`select submit_season_pick('PL', 'golden_glove', 1, $1)`, [mid])))).toMatch(/invalid_choice/);
    expect(await errorOf(as(u, () => sql(`select submit_season_pick('PL', 'champion', 1, 999999)`)))).toMatch(/invalid_choice/);
    expect(await errorOf(as(u, () => sql(`select submit_season_pick('PL', 'relegated', 4, $1)`, [t])))).toMatch(/invalid_slot/);
    const clTeam = await team('Real Test', 'CL');
    expect(await errorOf(as(u, () => sql(`select submit_season_pick('PL', 'champion', 1, $1)`, [clTeam])))).toMatch(/invalid_choice/);
  });

  it('hidden until they lock, then locked for good; right answers score', async () => {
    const t = await team('Newcastle');
    const [me, them] = [await user('s3'), await user('s4', { display_name: 'Them' })];
    await as(them, () => sql(`select submit_season_pick('PL', 'most_reds', 1, $1)`, [t]));
    expect((await as(me, () => sql(`select * from season_picks where user_id = $1`, [them]))).rows).toHaveLength(0);
    const { rows: [{ picks_lock_at }] } = await sql(`select picks_lock_at from competitions where id = 'PL'`);
    await sql(`update competitions set picks_lock_at = now() - interval '1 minute' where id = 'PL'`);
    try {
      expect((await as(me, () => sql(`select * from season_picks where user_id = $1`, [them]))).rows).toHaveLength(1);
      expect(await errorOf(as(them, () => sql(`select submit_season_pick('PL', 'champion', 1, $1)`, [t])))).toMatch(/locked/);
      await sql(`insert into season_results (competition_id, category, answers) values ('PL', 'most_reds', array[$1::int])`, [t]);
      const { rows } = await as(me, () => sql(`select * from leaderboard('PL') where user_id = $1`, [them]));
      expect(Number(rows[0].season_points)).toBe(8);
    } finally {
      await sql(`update competitions set picks_lock_at = $1 where id = 'PL'`, [picks_lock_at]);
      await sql(`delete from season_results`);
    }
  });
});
