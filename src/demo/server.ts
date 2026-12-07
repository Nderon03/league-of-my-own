/**
 * DEMO MODE: answers the app's database reads and RPCs from the in-memory store, following the
 * same rules as the real database: predictions close at kick-off and stay hidden from others till
 * then, season picks are hidden until they lock, 3 points for the result and 5 for the exact score,
 * TOP BINS clocks kept here (not by the screen). Only what the app actually asks for is here.
 */
import { ME, db, newId, tbToday } from './store';
import { weekOf } from '../lib/battles';
import { quickfireDemoRpc, type QuickfireBank } from '../blitz/quickfireDemo';

type Row = Record<string, unknown>;
interface Builder { url: URL; method: string; headers: Headers; body?: unknown; isMaybeSingle?: boolean }

const now = () => Date.now();
const fail = (code: string) => { throw Object.assign(new Error(code), { code }); };
const started = (matchId: unknown) => Date.parse(db.matches.find((m) => m.id === matchId)?.kickoff as string) <= now();
const lockAt = (comp: unknown) => Date.parse(db.competitions.find((c) => c.id === comp)!.picks_lock_at as string);
const final = (m: Row) => m.status === 'FINISHED' && m.home_goals != null && m.away_goals != null;
const sign = (x: number) => Math.sign(x);
export const matchPoints = (ph: number, pa: number, h: number, a: number) => (ph === h && pa === a ? 5 : sign(ph - pa) === sign(h - a) ? 3 : 0);

function match(r: Row, col: string, raw: string): boolean {
  const neg = raw.startsWith('not.');
  const [op, ...rest] = (neg ? raw.slice(4) : raw).split('.');
  const val = rest.join('.');
  const v = r[col];
  let ok = true;
  if (op === 'eq') ok = String(v) === val;
  else if (op === 'neq') ok = String(v) !== val;
  else if (op === 'gt') ok = String(v) > val;
  else if (op === 'lte') ok = String(v) <= val;
  else if (op === 'gte') ok = String(v) >= val;
  else if (op === 'lt') ok = String(v) < val;
  else if (op === 'in') { const set = new Set(val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))); ok = set.has(String(v)); }
  else if (op === 'is' && val === 'null') ok = v === null || v === undefined;
  return neg ? !ok : ok;
}

function filterRows(table: string, params: URLSearchParams): Row[] {
  let rows = [...(db[table] ?? [])];
  for (const [col, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(col)) continue;
    if (col === 'or') {
      // only the friend search uses it: username.ilike.%x%,display_name.ilike.%x%
      const term = decodeURIComponent(raw.match(/ilike\.%([^%,)]*)%/)?.[1] ?? '').toLowerCase();
      rows = rows.filter((r) => String(r.username ?? '').toLowerCase().includes(term) || String(r.display_name ?? '').toLowerCase().includes(term));
      continue;
    }
    if (col.startsWith('matches.')) { // an !inner join filter
      const c = col.slice(8);
      rows = rows.filter((r) => { const m = db.matches.find((x) => x.id === r.match_id); return !!m && match(m, c, raw); });
      continue;
    }
    rows = rows.filter((r) => match(r, col, raw));
  }
  // what RLS would hide
  if (table === 'friendships' || table === 'battles') rows = rows.filter((r) => r.user_a === ME || r.user_b === ME);
  if (table === 'predictions') rows = rows.filter((r) => r.user_id === ME || started(r.match_id));
  if (table === 'season_picks') rows = rows.filter((r) => r.user_id === ME || lockAt(r.competition_id) <= now());
  if (table === 'groups') rows = rows.filter((g) => db.memberships.some((m) => m.group_id === g.id && m.user_id === ME && !m.left_at));
  const order = params.get('order');
  if (order) {
    const keys = order.split(',').map((o) => o.split('.'));
    rows.sort((a, b) => {
      for (const [col, dir] of keys) {
        const x = a[col] as number, y = b[col] as number;
        if (x !== y) return (x > y ? 1 : -1) * (dir === 'desc' ? -1 : 1);
      }
      return 0;
    });
  }
  const off = Number(params.get('offset') ?? 0);
  const lim = params.get('limit');
  return rows.slice(off, lim ? off + Number(lim) : undefined);
}

/** The joins the app uses: predictions → matches, memberships → groups / profiles. */
function embed(table: string, select: string, rows: Row[]): Row[] {
  return rows.map((r) => {
    const out: Row = { ...r };
    if (table === 'predictions' && select.includes('matches!inner')) out.matches = db.matches.find((m) => m.id === r.match_id) ?? null;
    if (table === 'memberships' && select.includes('groups(')) out.groups = db.groups.find((g) => g.id === r.group_id) ?? null;
    if (table === 'memberships' && select.includes('profiles(')) out.profiles = db.profiles.find((p) => p.id === r.user_id) ?? null;
    return out;
  });
}

export async function demoQuery(b: Builder): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 100)); // feel like a network
  const table = b.url.pathname.split('/').pop()!;
  const params = b.url.searchParams;
  const single = (b.headers.get('Accept') ?? '').includes('pgrst.object');
  if (b.method === 'GET' || b.method === 'HEAD') {
    const rows = embed(table, params.get('select') ?? '*', filterRows(table, params));
    if (b.isMaybeSingle) return rows[0] ?? null;
    if (single) return rows[0] ?? fail('not found');
    return rows;
  }
  const body = (typeof b.body === 'string' ? JSON.parse(b.body) : b.body) as Row;
  if (b.method === 'PATCH') {
    for (const r of filterRows(table, params)) Object.assign(db[table].find((x) => x === r || x.id === r.id)!, body);
    return null;
  }
  return null;
}

function leaderboard(comp: string, group: string | null, matchday: number | null): Row[] {
  if (group && !db.memberships.some((m) => m.group_id === group && m.user_id === ME && !m.left_at)) fail('not_a_member');
  const season = db.competitions.find((c) => c.id === comp)!.season;
  const players = new Set((group ? db.memberships.filter((m) => m.group_id === group && !m.left_at).map((m) => m.user_id) : db.profiles.map((p) => p.id)) as string[]);
  const by = new Map<string, Row>();
  const row = (u: string) => {
    let r = by.get(u);
    if (!r) { const p = db.profiles.find((x) => x.id === u)!; r = { user_id: u, display_name: p.display_name, username: p.username, points: 0, match_points: 0, season_points: 0, exact: 0, results: 0, predicted: 0 }; by.set(u, r); }
    return r;
  };
  for (const pr of db.predictions) {
    if (!players.has(pr.user_id as string)) continue;
    const m = db.matches.find((x) => x.id === pr.match_id);
    if (!m || m.competition_id !== comp || m.season !== season || (matchday != null && m.matchday !== matchday) || !final(m)) continue;
    const pts = matchPoints(pr.home as number, pr.away as number, m.home_goals as number, m.away_goals as number);
    const r = row(pr.user_id as string);
    r.match_points = (r.match_points as number) + pts;
    r.exact = (r.exact as number) + (pts === 5 ? 1 : 0);
    r.results = (r.results as number) + (pts > 0 ? 1 : 0);
    r.predicted = (r.predicted as number) + 1;
  }
  if (matchday == null) {
    for (const s of db.season_picks) {
      if (s.competition_id !== comp || !players.has(s.user_id as string)) continue;
      const res = db.season_results.find((x) => x.competition_id === comp && x.category === s.category);
      if (!res || !(res.answers as number[]).includes(s.choice as number)) continue;
      const cat = db.pick_categories.find((c) => c.competition_id === comp && c.key === s.category)!;
      const r = row(s.user_id as string);
      r.season_points = (r.season_points as number) + (cat.points as number);
    }
  }
  if (group) for (const u of players) row(u);
  return [...by.values()]
    .map((r): Row => ({ ...r, points: (r.match_points as number) + (r.season_points as number) }))
    .sort((x, y) => (y.points as number) - (x.points as number) || (y.exact as number) - (x.exact as number) || (y.results as number) - (x.results as number) || String(x.display_name).localeCompare(String(y.display_name)));
}

// ── TOP BINS, as in the migration ────────────────────────────────────────────────────────────────
const CLOCK = 15;
const PLAN = ['easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard'];
const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
function ensureDay(day: string) {
  if (db.tb_days.some((d) => d.day === day)) return;
  const used = new Set<unknown>();
  const cats: unknown[] = [];
  PLAN.forEach((diff, i) => {
    const pool = shuffle(db.tb_questions.filter((q) => q.difficulty === diff && !used.has(q.id)));
    const q = pool.find((x) => !cats.includes(x.category)) ?? pool[0];
    if (!q) return;
    used.add(q.id); cats.push(q.category);
    db.tb_days.push({ day, slot: i + 1, question_id: q.id, shown: shuffle([0, 1, 2, 3]) });
  });
  // the others have had a go already, so there's a table to beat
  for (const u of db.profiles.filter((p) => p.id !== ME).slice(0, 7)) {
    let run = 0;
    for (const d of db.tb_days.filter((x) => x.day === day)) {
      const q = db.tb_questions.find((x) => x.id === d.question_id)!;
      const correct = Math.random() < (q.difficulty === 'easy' ? 0.85 : q.difficulty === 'medium' ? 0.6 : 0.35);
      const secs = 3 + Math.random() * 9;
      const points = correct ? tbPoints(q.difficulty as string, secs, run) : 0;
      run = correct ? run + 1 : 0;
      db.tb_plays.push({ user_id: u.id, day, slot: d.slot, shown_at: new Date(now() - 3_600_000).toISOString(), answered_at: new Date(now() - 3_590_000).toISOString(), choice: correct ? (d.shown as number[]).indexOf(0) : null, correct, points });
    }
  }
}
const tbPoints = (diff: string, secs: number, run: number) =>
  (diff === 'easy' ? 100 : diff === 'medium' ? 150 : 200) + Math.max(0, Math.min(100, Math.round((100 * (CLOCK - Math.max(secs, 3))) / (CLOCK - 3)))) + Math.min(100, 20 * run);
const options = (q: Row, shown: number[]) => shown.map((s) => (s === 0 ? q.answer : (q.wrong as string[])[s - 1]));
const myPlay = (day: string, slot: number) => db.tb_plays.find((p) => p.user_id === ME && p.day === day && p.slot === slot);
const over = (p: Row) => !!p.answered_at || now() >= Date.parse(p.shown_at as string) + (CLOCK + 2) * 1000;

function tbRpc(fn: string, a: Record<string, unknown>): unknown {
  const day = tbToday();
  ensureDay(day);
  const dayRows = db.tb_days.filter((d) => d.day === day).sort((x, y) => (x.slot as number) - (y.slot as number));
  const q = (d: Row) => db.tb_questions.find((x) => x.id === d.question_id)!;
  switch (fn) {
    case 'tb_today':
      return {
        day, now: new Date().toISOString(), clock: CLOCK, players: new Set(db.tb_plays.filter((p) => p.day === day).map((p) => p.user_id)).size,
        shots: dayRows.map((d) => {
          const p = myPlay(day, d.slot as number);
          const qq = q(d);
          const done = p && over(p);
          return {
            slot: d.slot, difficulty: qq.difficulty, category: qq.category, comp: qq.comp,
            state: !p ? 'todo' : done ? 'done' : 'live', correct: p?.correct ?? null, points: p?.points ?? 0,
            prompt: p ? qq.prompt : null, options: p ? options(qq, d.shown as number[]) : null, choice: p?.choice ?? null,
            answer: done ? (d.shown as number[]).indexOf(0) : null, fact: done ? qq.fact : null,
            ends_at: p && !p.answered_at ? new Date(Date.parse(p.shown_at as string) + CLOCK * 1000).toISOString() : null,
          };
        }),
      };
    case 'tb_kickoff': {
      const d = dayRows.find((x) => x.slot === a.p_slot) ?? fail('question_not_found');
      if (dayRows.some((x) => (x.slot as number) < (a.p_slot as number) && !myPlay(day, x.slot as number))) fail('out_of_order');
      let p = myPlay(day, a.p_slot as number);
      if (!p) { p = { user_id: ME, day, slot: a.p_slot, shown_at: new Date().toISOString(), answered_at: null, choice: null, correct: null, points: 0 }; db.tb_plays.push(p); }
      const qq = q(d as Row);
      return { slot: a.p_slot, difficulty: qq.difficulty, category: qq.category, comp: qq.comp, prompt: qq.prompt, options: options(qq, (d as Row).shown as number[]), ends_at: new Date(Date.parse(p.shown_at as string) + CLOCK * 1000).toISOString(), now: new Date().toISOString(), answered: !!p.answered_at };
    }
    case 'tb_answer': {
      const p = myPlay(day, a.p_slot as number) ?? fail('not_started');
      if ((p as Row).answered_at) fail('already_answered');
      const d = dayRows.find((x) => x.slot === a.p_slot)!;
      const qq = q(d);
      const secs = (now() - Date.parse((p as Row).shown_at as string)) / 1000;
      const late = secs > CLOCK + 1.5;
      const choice = a.p_choice as number | null;
      const correct = !late && choice != null && (d.shown as number[])[choice] === 0;
      let run = 0;
      if (correct) for (const x of dayRows.filter((y) => (y.slot as number) < (a.p_slot as number)).reverse()) { if (myPlay(day, x.slot as number)?.correct !== true) break; run += 1; }
      const points = correct ? tbPoints(qq.difficulty as string, secs, run) : 0;
      Object.assign(p as Row, { answered_at: new Date().toISOString(), choice: late ? null : choice, correct, points });
      const all = db.tb_plays.filter((x) => x.day === day && x.slot === a.p_slot && x.answered_at);
      return { correct, late, points, run: correct ? run + 1 : 0, answer: (d.shown as number[]).indexOf(0), fact: qq.fact, secs: Math.round(secs * 10) / 10, share: all.filter((x) => x.correct).length / all.length };
    }
    case 'tb_leaderboard': {
      const days = (a.p_days as number) ?? 1;
      const from = new Date(Date.parse(day) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
      const members = a.p_group ? new Set(db.memberships.filter((m) => m.group_id === a.p_group && !m.left_at).map((m) => m.user_id)) : null;
      const by = new Map<string, Row>();
      for (const p of db.tb_plays.filter((x) => x.answered_at && (x.day as string) >= from && (x.day as string) <= day && (!members || members.has(x.user_id)))) {
        const pr = db.profiles.find((x) => x.id === p.user_id)!;
        const r = by.get(p.user_id as string) ?? { user_id: p.user_id, display_name: pr.display_name, username: pr.username, points: 0, correct: 0, days: new Set() };
        r.points = (r.points as number) + (p.points as number);
        r.correct = (r.correct as number) + (p.correct ? 1 : 0);
        (r.days as Set<unknown>).add(p.day);
        by.set(p.user_id as string, r);
      }
      return [...by.values()].map(({ days: d, ...r }): Row => ({ ...r, played: (d as Set<unknown>).size })).sort((x, y) => (y.points as number) - (x.points as number) || (y.correct as number) - (x.correct as number));
    }
    case 'tb_me': {
      const mine = db.tb_plays.filter((p) => p.user_id === ME && p.answered_at);
      const byDay = new Map<string, { pts: number; right: number }>();
      for (const p of mine) { const r = byDay.get(p.day as string) ?? { pts: 0, right: 0 }; r.pts += p.points as number; r.right += p.correct ? 1 : 0; byDay.set(p.day as string, r); }
      return { days: byDay.size, points: [...byDay.values()].reduce((s, r) => s + r.pts, 0), best: Math.max(0, ...[...byDay.values()].map((r) => r.pts)), perfect: [...byDay.values()].filter((r) => r.right === 10).length, streak: byDay.size ? 1 : 0 };
    }
  }
  return fail(`Not available in the demo (${fn})`);
}

export async function demoRpc(fn: string, a: Record<string, unknown>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120));
  if (fn.startsWith('tb_')) return tbRpc(fn, a);
  if (fn.startsWith('blitz_')) return quickfireDemoRpc(blitzBank(), fn, a);
  switch (fn) {
    case 'ensure_profile': return null;
    case 'username_available': return !db.profiles.some((p) => String(p.username).toLowerCase() === String(a.p_username).toLowerCase());
    case 'submit_prediction': {
      const m = db.matches.find((x) => x.id === a.p_match) ?? fail('no_such_match');
      if (started((m as Row).id)) fail('locked');
      if ((m as Row).home_team_id == null || (m as Row).away_team_id == null) fail('teams_unknown');
      const h = a.p_home as number, aw = a.p_away as number;
      if (!(h >= 0 && h <= 20 && aw >= 0 && aw <= 20)) fail('invalid_score');
      db.predictions = db.predictions.filter((p) => !(p.user_id === ME && p.match_id === a.p_match));
      db.predictions.push({ user_id: ME, match_id: a.p_match, home: h, away: aw, predicted_at: new Date().toISOString() });
      return null;
    }
    case 'set_bold': {
      const m = db.matches.find((x) => x.id === a.p_match) ?? fail('no_such_match');
      if (started((m as Row).id)) fail('locked');
      const mine = db.predictions.find((p) => p.user_id === ME && p.match_id === a.p_match) ?? fail('no_prediction');
      if (a.p_on) for (const p of db.predictions) if (p.user_id === ME && p.match_id !== a.p_match && db.matches.find((x) => x.id === p.match_id)?.matchday === (m as Row).matchday) p.bold = false;
      (mine as Row).bold = !!a.p_on;
      return null;
    }
    case 'sports_brain_week': return a.p_week === 1
      ? [{ rank: 1, user_id: 'demo-ada', display_name: 'Ada', score: 212, apps: 3, wrestling: 70, f1: 67, football: 75, calls: 31, week_start: '2026-11-23' }]
      : [
        { rank: 1, user_id: 'demo-ada', display_name: 'Ada', score: 198, apps: 3, wrestling: 64, f1: 71, football: 63, calls: 28, week_start: '2026-11-30' },
        { rank: 2, user_id: ME, display_name: 'You', score: 142, apps: 2, wrestling: null, f1: 72, football: 70, calls: 19, week_start: '2026-11-30' },
        { rank: 3, user_id: 'demo-bo', display_name: 'Bo', score: 80, apps: 1, wrestling: null, f1: 80, football: null, calls: 5, week_start: '2026-11-30' },
      ];
    case 'sports_brain': return [
      { rank: 1, user_id: 'demo-ada', display_name: 'Ada', brain: 251, apps: 3, wrestling: 88, f1: 79, football: 84 },
      { rank: 2, user_id: ME, display_name: 'You', brain: 155, apps: 2, wrestling: null, football: 74, f1: 81 },
      { rank: 3, user_id: 'demo-bo', display_name: 'Bo', brain: 97, apps: 1, wrestling: null, f1: 97, football: null },
    ];
    case 'my_club': return [];
    case 'pick_bonuses': return [];
    case 'clear_prediction':
      if (started(a.p_match)) fail('locked');
      db.predictions = db.predictions.filter((p) => !(p.user_id === ME && p.match_id === a.p_match));
      return null;
    case 'prediction_split': {
      if (!started(a.p_match)) return [{ home_wins: 0, draws: 0, away_wins: 0, total: 0 }];
      const ps = db.predictions.filter((p) => p.match_id === a.p_match);
      return [{ home_wins: ps.filter((p) => (p.home as number) > (p.away as number)).length, draws: ps.filter((p) => p.home === p.away).length, away_wins: ps.filter((p) => (p.home as number) < (p.away as number)).length, total: ps.length }];
    }
    case 'leaderboard': return leaderboard(a.p_competition as string, (a.p_group as string) ?? null, (a.p_matchday as number) ?? null);
    case 'submit_season_pick':
    case 'clear_season_pick': {
      if (lockAt(a.p_competition) <= now()) fail('locked');
      const cat = db.pick_categories.find((c) => c.competition_id === a.p_competition && c.key === a.p_category) ?? fail('no_such_category');
      if ((a.p_slot as number) < 1 || (a.p_slot as number) > ((cat as Row).slots as number)) fail('invalid_slot');
      db.season_picks = db.season_picks.filter((p) => !(p.user_id === ME && p.competition_id === a.p_competition && p.category === a.p_category && (p.slot === a.p_slot || (fn === 'submit_season_pick' && p.choice === a.p_choice))));
      if (fn === 'submit_season_pick') db.season_picks.push({ user_id: ME, competition_id: a.p_competition, category: a.p_category, slot: a.p_slot, choice: a.p_choice, picked_at: new Date().toISOString() });
      return null;
    }
    case 'admin_set_season_result': {
      db.season_results = db.season_results.filter((r) => !(r.competition_id === a.p_competition && r.category === a.p_category));
      if ((a.p_answers as number[])?.length) db.season_results.push({ competition_id: a.p_competition, category: a.p_category, answers: a.p_answers, settled_at: new Date().toISOString() });
      return null;
    }
    case 'start_battle': {
      const friend = a.p_friend as string;
      const [ua, ub] = [ME, friend].sort();
      if (!db.friendships.some((x) => x.user_a === ua && x.user_b === ub && x.status === 'accepted')) throw new Error('not_friends');
      const week = weekOf(new Date().toISOString());
      if (db.battles.some((b) => b.week === week && (b.user_a === ME || b.user_b === ME))) throw new Error('already_battling');
      db.battles.push({ week, user_a: ua, user_b: ub, started_by: ME, created_at: new Date().toISOString() });
      return week;
    }
    case 'friend_request':
    case 'friend_respond':
    case 'friend_remove': {
      const other = a.p_user as string;
      const [ua, ub] = [ME, other].sort();
      const f = db.friendships.find((x) => x.user_a === ua && x.user_b === ub);
      if (fn === 'friend_remove' || (fn === 'friend_respond' && !a.p_accept)) { db.friendships = db.friendships.filter((x) => x !== f); return null; }
      if (f) { if (fn === 'friend_respond' || f.requested_by !== ME) f.status = 'accepted'; return f.status === 'accepted' ? 'friends' : 'requested'; }
      if (fn === 'friend_request') db.friendships.push({ user_a: ua, user_b: ub, requested_by: ME, status: 'pending', created_at: new Date().toISOString() });
      return 'requested';
    }
    case 'create_group': {
      const g = { id: newId(), name: a.p_name, invite_code: Math.random().toString(36).slice(2, 8).toUpperCase(), created_by: ME, created_at: new Date().toISOString() };
      db.groups.push(g);
      db.memberships.push({ group_id: g.id, user_id: ME, role: 'owner', joined_at: g.created_at, left_at: null });
      return g;
    }
    case 'group_preview': {
      const g = db.groups.find((x) => x.invite_code === String(a.p_code).trim().toUpperCase());
      return g ? [{ name: g.name, members: db.memberships.filter((m) => m.group_id === g.id && !m.left_at).length }] : [];
    }
    case 'join_group': {
      const g = db.groups.find((x) => x.invite_code === String(a.p_code).trim().toUpperCase()) ?? fail('invalid_code');
      const m = db.memberships.find((x) => x.group_id === (g as Row).id && x.user_id === ME);
      if (m) m.left_at = null; else db.memberships.push({ group_id: (g as Row).id, user_id: ME, role: 'member', joined_at: new Date().toISOString(), left_at: null });
      return g;
    }
    case 'leave_group': {
      const m = db.memberships.find((x) => x.group_id === a.p_group && x.user_id === ME);
      if (m) m.left_at = new Date().toISOString();
      return null;
    }
    case 'rename_group': { const g = db.groups.find((x) => x.id === a.p_group); if (g) g.name = a.p_name; return null; }
    case 'reset_invite_code': { const g = db.groups.find((x) => x.id === a.p_group)!; g.invite_code = Math.random().toString(36).slice(2, 8).toUpperCase(); return g.invite_code; }
    case 'remove_member': { const m = db.memberships.find((x) => x.group_id === a.p_group && x.user_id === a.p_user); if (m) m.left_at = new Date().toISOString(); return null; }
    case 'make_host': {
      db.memberships.filter((x) => x.group_id === a.p_group).forEach((x) => { x.role = x.user_id === a.p_user ? 'owner' : 'member'; });
      return null;
    }
    case 'delete_group':
      db.groups = db.groups.filter((g) => g.id !== a.p_group);
      db.memberships = db.memberships.filter((m) => m.group_id !== a.p_group);
      return null;
    default:
      return fail(`Not available in the demo (${fn})`);
  }
}

let bank: QuickfireBank | null = null;
/** Blitz in the demo: the Top Bins bank (minus questions that need the four options), and the demo friends */
function blitzBank(): QuickfireBank {
  if (bank) return bank;
  bank = {
    questions: db.tb_questions.filter((q) => q.active !== false && !/of these|\bnot\b|following/i.test(String(q.prompt)))
      .map((q) => ({ id: String(q.id), prompt: String(q.prompt), answer: String(q.answer), difficulty: String(q.difficulty) })),
    me: ME,
    friends: db.profiles.filter((p) => p.id !== ME).slice(0, 4).map((p) => ({ id: p.id as string, name: p.display_name as string })),
  };
  return bank;
}
