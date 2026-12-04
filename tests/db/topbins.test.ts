import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

type Shot = { slot: number; state: string; difficulty: string; prompt: string | null; answer: number | null };
const today = async (u: string) => (await as(u, () => sql('select tb_today() as t'))).rows[0].t as { day: string; shots: Shot[] };
const kick = async (u: string, slot: number) => (await as(u, () => sql('select tb_kickoff($1) as k', [slot]))).rows[0].k;
const shoot = async (u: string, slot: number, choice: number | null) => (await as(u, () => sql('select tb_answer($1, $2) as a', [slot, choice]))).rows[0].a;
/** where the right answer is shown for a slot today (what a perfect player would tap) */
const right = async (slot: number) => (await sql(`select array_position(shown, 0) - 1 as i from tb_days where day = tb_today_date() and slot = $1`, [slot])).rows[0].i as number;
/** pretend the question went up `secs` seconds ago */
const ago = (u: string, slot: number, secs: number) => sql(`update tb_plays set shown_at = now() - make_interval(secs => $3) where user_id = $1 and day = tb_today_date() and slot = $2`, [u, slot, secs]);

describe('TOP BINS', () => {
  it('the bank is loaded and today is three easy, four medium, three hard, questions hidden until shot', async () => {
    expect((await sql('select count(*)::int as n from tb_questions where active')).rows[0].n).toBeGreaterThan(200);
    const t = await today(await user('tb1'));
    expect(t.shots.map((s) => s.difficulty)).toEqual(['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard']);
    expect(t.shots.every((s) => s.state === 'todo' && s.prompt === null && s.answer === null)).toBe(true);
  });

  it('players can’t read the questions or the answers directly', async () => {
    const u = await user('tb2');
    expect(await errorOf(as(u, () => sql('select answer from tb_questions limit 1')))).toMatch(/permission denied/);
    expect(await errorOf(as(u, () => sql('select shown from tb_days limit 1')))).toMatch(/permission denied/);
    expect(await errorOf(as(u, () => sql('select tb_ensure_day(current_date)')))).toMatch(/permission denied/);
    expect(await errorOf(as(null, () => sql('select tb_today()')))).toMatch(/permission denied/);
  });

  it('in order, one go each, and reloading doesn’t restart the clock', async () => {
    const u = await user('tb3');
    expect(await errorOf(kick(u, 2))).toMatch(/out_of_order/);
    const k1 = await kick(u, 1);
    expect(k1.options).toHaveLength(4);
    await ago(u, 1, 5);
    const k2 = await kick(u, 1); // a reload
    expect(Date.parse(k2.ends_at)).toBeLessThan(Date.parse(k1.ends_at));
    const a = await shoot(u, 1, await right(1));
    expect(a).toMatchObject({ correct: true, late: false, run: 1 });
    expect(await errorOf(shoot(u, 1, 0))).toMatch(/already_answered/);
  });

  it('scores: difficulty, speed and a run of right answers; nothing when wrong or late', async () => {
    const u = await user('tb4');
    await kick(u, 1); await ago(u, 1, 2);
    expect((await shoot(u, 1, await right(1))).points).toBe(100 + 100);          // easy, inside 3s
    await kick(u, 2); await ago(u, 2, 9);
    expect((await shoot(u, 2, await right(2))).points).toBe(100 + 50 + 20);      // half the speed bonus, a run of 1
    await kick(u, 3); await ago(u, 3, 4);
    expect((await shoot(u, 3, ((await right(3)) + 1) % 4)).points).toBe(0);     // wrong
    await kick(u, 4); await ago(u, 4, 20);
    expect(await shoot(u, 4, await right(4))).toMatchObject({ correct: false, late: true, points: 0 }); // too late
    await kick(u, 5); await ago(u, 5, 3);
    expect(await shoot(u, 5, await right(5))).toMatchObject({ points: 150 + 100, run: 1 });             // the run reset
  });

  it('the day’s table, a group’s table, and your record', async () => {
    const [a, b] = [await user('tb5'), await user('tb6')];
    for (const u of [a, b]) { await kick(u, 1); await ago(u, 1, 2); await shoot(u, 1, u === a ? await right(1) : ((await right(1)) + 1) % 4); }
    const rows = (await as(a, () => sql('select * from tb_leaderboard()'))).rows;
    const ra = rows.find((r) => r.user_id === a)!;
    const rb = rows.find((r) => r.user_id === b)!;
    expect(Number(ra.points)).toBe(200);
    expect(rows.indexOf(ra)).toBeLessThan(rows.indexOf(rb));
    const g = (await as(a, () => sql(`select (create_group('Quiz night')).id as id`))).rows[0].id;
    expect(await errorOf(as(b, () => sql('select * from tb_leaderboard(null, $1)', [g])))).toMatch(/not_a_member/);
    const me = (await as(a, () => sql('select tb_me() as m'))).rows[0].m;
    expect(me).toMatchObject({ days: 1, points: 200, best: 200, perfect: 0, streak: 1 });
  });
});

describe('season answers set by hand', () => {
  it('admins only', async () => {
    const u = await user('adm1');
    expect(await errorOf(as(u, () => sql(`select admin_set_season_result('PL', 'golden_glove', array[1])`)))).toMatch(/admins_only/);
    await sql('update profiles set is_admin = true where id = $1', [u]);
    await as(u, () => sql(`select admin_set_season_result('PL', 'most_reds', array[1, 2])`));
    expect((await sql(`select answers from season_results where competition_id = 'PL' and category = 'most_reds'`)).rows[0].answers).toEqual([1, 2]);
    await as(u, () => sql(`select admin_set_season_result('PL', 'most_reds', array[]::int[])`));
    expect((await sql(`select count(*)::int as n from season_results where category = 'most_reds'`)).rows[0].n).toBe(0);
    expect(await errorOf(as(u, () => sql(`select admin_set_season_result('PL', 'nope', array[1])`)))).toMatch(/no_such_category/);
  });
});
