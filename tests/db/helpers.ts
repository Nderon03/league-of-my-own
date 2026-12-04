/** Shared helpers for database tests: run as a player, make users, make teams and matches. */
import { Client } from 'pg';
import { randomUUID } from 'crypto';

export const db = new Client({ connectionString: process.env.DATABASE_URL, options: '-c search_path=lomo,extensions,public' });
export const sql = (text: string, params: unknown[] = []) => db.query(text, params);

/** Run fn as a signed-in player (or signed out when uid is null), inside a transaction. */
export async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query('begin');
  try {
    await db.query(`set local role ${uid ? 'authenticated' : 'anon'}`);
    if (uid) await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    const out = await fn();
    await db.query('commit');
    return out;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}

export async function user(name: string, meta: Record<string, string> = {}) {
  const id = randomUUID();
  await sql('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id, `${name}@example.test`, meta]);
  return id;
}

export async function errorOf(p: Promise<unknown>): Promise<string> {
  try { await p; return ''; } catch (e) { return (e as Error).message; }
}

let next = 1_000_000 + Math.floor(Math.random() * 900_000_000);
/** A team in a competition (the Premier League unless said otherwise). */
export async function team(name: string, comp: 'PL' | 'CL' = 'PL') {
  const id = next++;
  await sql('insert into teams (id, name, short_name) values ($1, $2, $2)', [id, name]);
  await sql('insert into team_competitions values ($1, $2)', [id, comp]);
  return id;
}

export async function player(name: string, teamId: number, position = 'Offence') {
  const id = next++;
  await sql('insert into players (id, name, team_id, position) values ($1, $2, $3, $4)', [id, name, teamId, position]);
  return id;
}

/** A match `mins` minutes from now (negative = already kicked off). */
export async function match(home: number, away: number, mins = 60, comp: 'PL' | 'CL' = 'PL', matchday = 1) {
  const id = next++;
  await sql(`insert into matches (id, competition_id, season, matchday, kickoff, home_team_id, away_team_id)
             values ($1, $2, 2026, $3, now() + make_interval(mins => $4), $5, $6)`, [id, comp, matchday, mins, home, away]);
  return id;
}

/** Kick a match off and finish it with this score. */
export async function finish(id: number, h: number, a: number) {
  await sql(`update matches set kickoff = least(kickoff, now() - interval '2 hours'), status = 'FINISHED', home_goals = $2, away_goals = $3 where id = $1`, [id, h, a]);
}
