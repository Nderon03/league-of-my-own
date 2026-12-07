/** BLITZ (quickfire) against real Postgres: the same run of Top Bins questions for both, typed answers, 60 seconds. */
import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

type Tick = { raw: string; correct: boolean } | null;
type Player = { name: string; me: boolean; state: string; score: number | null };
type View = {
  id: string; code: string; prompt: string | null; q_number: number | null; can_join: boolean; finished: boolean; mode: string;
  players: Player[]; review: { n: number; prompt: string; answer: string; me: Tick; them: Tick }[] | null;
};
type Guess = { correct: boolean; answer: string | null; next: string | null; q_number: number; score: number };
const call = <T>(u: string, fn: string, ...args: unknown[]) =>
  as(u, async () => (await sql(`select ${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as r`, args)).rows[0].r as T);
/** the right answer to question n of a game (test helper, run as the database owner) */
const answerOf = async (code: string, n: number) =>
  (await sql(`select q.answer from blitz_games g join tb_questions q on q.id = g.questions[$2] where g.code = $1`, [code, n])).rows[0].answer as string;
const matches = async (answer: string, typed: string) => (await sql('select bz_matches($1, $2) as m', [answer, typed])).rows[0].m as boolean;

describe('BLITZ quickfire', () => {
  it('typed answers are matched kindly, but not too kindly', async () => {
    const yes: [string, string][] = [
      ['Leicester City', 'leicester'], ['Leicester City', 'LEICESTER CITY'], ['Manchester United', 'Man Utd'], ['Manchester City', 'man city'],
      ['Tottenham Hotspur', 'Spurs'], ['Sergio Agüero', 'aguero'], ['Ole Gunnar Solskjær', 'Solskjaer'], ['Ole Gunnar Solskjær', 'gunnar solskjaer'],
      ['Inter Milan', 'Inter'], ['Bayern Munich', 'bayern'], ['AFC Bournemouth', 'Bournemouth'], ['Brighton & Hove Albion', 'brighton'],
      ['Brighton & Hove Albion', 'Brighton and Hove Albion'], ['St James’ Park', "St. James' Park"], ['4–0', '4-0'], ['8', 'eight'], ['36', '36'],
      ['2006–07', '2006/07'], ['2006–07', '06-07'], ['Atlético Madrid', 'atletico'], ['Paris Saint-Germain', 'PSG'], ['Real Madrid', 'real madrid'],
      ['Arsenal', 'the arsenal'], ['Arsenal', ' arsenal fc '],
    ];
    for (const [a, t] of yes) expect([a, t, await matches(a, t)]).toEqual([a, t, true]);
    const no: [string, string][] = [
      ['Manchester United', 'united'], ['Manchester United', 'manchester'], ['Manchester City', 'Manchester United'], ['Leicester City', 'city'],
      ['Real Madrid', 'madrid'], ['Real Madrid', 'real'], ['4–0', '4'], ['36', '3'], ['Arsenal', ''], ['Chelsea', 'arsenal'], ['Inter Milan', 'milan'],
      ['Harry Kane', 'har'], ['2006–07', '2007'],
    ];
    for (const [a, t] of no) expect([a, t, await matches(a, t)]).toEqual([a, t, false]);
    // every answer in the bank, typed plainly (no accents, any case), counts
    const { rows } = await sql(`select answer from tb_questions where active and not bz_matches(answer, lower(answer)) or not bz_matches(answer, upper(answer))`);
    expect(rows).toEqual([]);
    const { rows: [n] } = await sql(`select count(*)::int as n from tb_questions where active and prompt !~* '(of these|\\mnot\\M|following)'`);
    expect(n.n).toBeGreaterThan(150);
  });

  it('a run of questions, easy first, hidden until you start; one answer each; skips allowed', async () => {
    const a = await user('qf1');
    const { code } = await call<{ code: string }>(a, 'blitz_create');
    const g = (await sql(`select questions, (select array_agg(q.difficulty order by i) from unnest(questions) with ordinality u(id, i) join tb_questions q on q.id = u.id) as d from blitz_games where code = $1`, [code])).rows[0];
    expect(g.questions).toHaveLength(30);
    expect(g.d.slice(0, 10).every((x: string) => x === 'easy')).toBe(true);
    expect(g.d.slice(-8).every((x: string) => x === 'hard')).toBe(true);
    const before = await call<View>(a, 'blitz_view', code);
    expect(before).toMatchObject({ prompt: null, mode: 'quickfire', review: null });
    expect(JSON.stringify(before)).not.toMatch(/answer/);
    const started = await call<View>(a, 'blitz_start', code);
    expect(started.prompt).toBeTruthy();
    expect(started.q_number).toBe(1);
    const right = await call<Guess>(a, 'blitz_guess', code, (await answerOf(code, 1)).toLowerCase());
    expect(right).toMatchObject({ correct: true, answer: null, q_number: 2, score: 1 });
    expect(right.next).toBeTruthy();
    const wrong = await call<Guess>(a, 'blitz_guess', code, 'definitely not this');
    expect(wrong).toMatchObject({ correct: false, answer: await answerOf(code, 2), q_number: 3, score: 1 });
    const skip = await call<Guess>(a, 'blitz_guess', code, '');
    expect(skip).toMatchObject({ correct: false, empty: true, q_number: 4 });
    expect((await call<View>(a, 'blitz_view', code)).q_number).toBe(4);
    const done = await call<View>(a, 'blitz_finish', code);
    expect(done.finished).toBe(true);
    expect(done.prompt).toBeNull();
    expect(done.players[0]).toMatchObject({ me: true, state: 'done', score: 1 });
    expect(done.review!.map((r) => r.me?.correct)).toEqual([true, false, false]);
    expect(done.review![2].me!.raw).toBe('');
    expect(await errorOf(call(a, 'blitz_guess', code, 'x'))).toMatch(/blitz_time_up/);
  });

  it('your friend gets the same run; their ticks show once you’ve both played; head to head only', async () => {
    const a = await user('qf2'); const b = await user('qf3'); const c = await user('qf4');
    const { code } = await call<{ code: string }>(a, 'blitz_create');
    await call(a, 'blitz_start', code);
    const firstA = (await call<View>(a, 'blitz_view', code)).prompt;
    await call(a, 'blitz_guess', code, await answerOf(code, 1));
    await call(a, 'blitz_finish', code);
    const lobby = await call<View>(b, 'blitz_view', code);
    expect(lobby.can_join).toBe(true);
    expect(lobby.players.find((p) => !p.me)).toMatchObject({ state: 'done', score: 1 });
    const mid = await call<View>(b, 'blitz_start', code);
    expect(mid.prompt).toBe(firstA);
    // while they play, your review doesn't show their answers
    expect((await call<View>(a, 'blitz_view', code)).review!.every((r) => r.them === null)).toBe(true);
    await call(b, 'blitz_guess', code, await answerOf(code, 1));
    await call(b, 'blitz_guess', code, await answerOf(code, 2));
    const end = await call<View>(b, 'blitz_finish', code);
    expect(end.players.map((p) => p.score)).toEqual([1, 2]);
    expect(end.review).toHaveLength(2);
    expect(end.review![1]).toMatchObject({ me: { correct: true }, them: null }); // a never reached question 2
    expect((await call<View>(a, 'blitz_view', code)).review![0]).toMatchObject({ me: { correct: true }, them: { correct: true } });
    expect(await errorOf(call(c, 'blitz_start', code))).toMatch(/blitz_full/);
    const mine = await call<{ code: string; my_score: number; them: { score: number } }[]>(a, 'blitz_mine');
    expect(mine.find((x) => x.code === code)).toMatchObject({ my_score: 1, them: { score: 2 } });
  });

  it('the server keeps the clock; answering the whole run ends your turn', async () => {
    const a = await user('qf5');
    const { code } = await call<{ code: string }>(a, 'blitz_create');
    await call(a, 'blitz_start', code);
    await sql(`update blitz_players p set started_at = now() - interval '70 seconds' from blitz_games g where g.id = p.game_id and g.code = $1`, [code]);
    expect(await errorOf(call(a, 'blitz_guess', code, 'x'))).toMatch(/blitz_time_up/);
    const b = await user('qf6');
    const g2 = await call<{ code: string }>(b, 'blitz_create');
    await call(b, 'blitz_start', g2.code);
    let last: Guess | null = null;
    for (let i = 0; i < 30; i++) last = await call<Guess>(b, 'blitz_guess', g2.code, '');
    expect(last!.next).toBeNull();
    expect((await call<View>(b, 'blitz_view', g2.code)).finished).toBe(true);
  });

  it('players can’t read the tables directly; signed-out visitors get nothing; rematches are for players', async () => {
    const a = await user('qf7'); const b = await user('qf8');
    const g = await call<{ id: string }>(a, 'blitz_create');
    expect(await errorOf(as(a, () => sql('select * from blitz_games')))).toMatch(/permission denied/);
    expect(await errorOf(as(null, () => sql('select blitz_create()')))).toMatch(/permission denied|not_signed_in/);
    expect(await errorOf(call(b, 'blitz_create', g.id))).toMatch(/not_your_game/);
  });
});
