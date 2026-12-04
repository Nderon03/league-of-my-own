import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('accounts shared with BOOKED IT and GRAND PIX', () => {
  it('existing accounts and new sign-ups (from any app) get a profile', async () => {
    expect((await sql(`select count(*)::int n from profiles where id = '11111111-1111-4111-8111-111111111111'`)).rows[0].n).toBe(1);
    const u = await user('both', { username: 'both_apps', display_name: 'Both Apps' });
    expect((await sql('select username, display_name from profiles where id = $1', [u])).rows[0]).toEqual({ username: 'both_apps', display_name: 'Both Apps' });
    expect((await sql('select count(*)::int n from public.profiles where id = $1', [u])).rows[0].n).toBe(1); // the neighbour still works
  });

  it('push tokens are private; you can only edit your own card', async () => {
    const [me, them] = [await user('c1'), await user('c2')];
    expect(await errorOf(as(me, () => sql('select push_token from profiles where id = $1', [them])))).toMatch(/permission denied/);
    await as(me, () => sql(`update profiles set tagline = 'Top bins only' where id = $1`, [me]));
    await as(me, () => sql(`update profiles set tagline = 'hacked' where id = $1`, [them]));
    expect((await sql('select tagline from profiles where id = $1', [them])).rows[0].tagline).toBeNull();
    expect(await errorOf(as(me, () => sql(`update profiles set is_admin = true where id = $1`, [me])))).toMatch(/permission denied/);
  });

  it('signed-out visitors see nothing', async () => {
    expect(await errorOf(as(null, () => sql('select * from matches')))).toMatch(/permission denied/);
    expect(await errorOf(as(null, () => sql('select * from profiles')))).toMatch(/permission denied/);
  });
});

describe('groups', () => {
  it('create, join by code, host tools are host-only, a leaving host hands over', async () => {
    const [host, m, outsider] = [await user('g1'), await user('g2'), await user('g3')];
    const { rows: [g] } = await as(host, () => sql(`select * from create_group('Sunday League')`));
    expect(g.invite_code).toMatch(/^[A-Z2-9]{6}$/);
    expect((await as(m, () => sql('select * from group_preview($1)', [g.invite_code.toLowerCase()]))).rows[0]).toMatchObject({ name: 'Sunday League', members: '1' });
    await as(m, () => sql('select join_group($1)', [g.invite_code]));
    expect(await errorOf(as(m, () => sql(`select rename_group($1, 'Mine')`, [g.id])))).toMatch(/host_only/);
    expect((await as(outsider, () => sql('select * from groups where id = $1', [g.id]))).rows).toHaveLength(0);
    expect(await errorOf(as(outsider, () => sql(`select * from leaderboard('PL', $1)`, [g.id])))).toMatch(/not_a_member/);
    const { rows: table } = await as(m, () => sql(`select * from leaderboard('PL', $1)`, [g.id]));
    expect(table).toHaveLength(2); // members show even with no points yet
    await as(host, () => sql('select leave_group($1)', [g.id]));
    await as(m, () => sql(`select rename_group($1, 'Mine')`, [g.id]));
  });
});

describe('friends', () => {
  it('request, accept, only the two of you can see it', async () => {
    const [a, b, c] = [await user('f1'), await user('f2'), await user('f3')];
    expect((await as(a, () => sql('select friend_request($1) r', [b]))).rows[0].r).toBe('requested');
    expect((await as(c, () => sql('select * from friendships'))).rows).toHaveLength(0);
    await as(b, () => sql('select friend_respond($1, true)', [a]));
    expect((await as(a, () => sql('select status from friendships'))).rows[0].status).toBe('accepted');
  });
});
