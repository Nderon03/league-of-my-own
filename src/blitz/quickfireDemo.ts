/**
 * DEMO MODE for BLITZ quickfire: games kept in memory, against made-up friends. The same run of
 * Top Bins questions for both players; a Blitz you send gets "played" by a friend a few seconds
 * after your turn. The typed-answer check copies the server's (lomo.bz_matches).
 */
const ALIAS: Record<string, string> = {
  'man utd': 'manchester united', 'man united': 'manchester united', mufc: 'manchester united', utd: 'manchester united',
  'man city': 'manchester city', city: 'manchester city', mcfc: 'manchester city', spurs: 'tottenham hotspur', tottenham: 'tottenham hotspur',
  thfc: 'tottenham hotspur', wolves: 'wolverhampton wanderers', boro: 'middlesbrough', forest: 'nottingham forest', psg: 'paris saint germain',
  'paris sg': 'paris saint germain', barca: 'barcelona', bvb: 'borussia dortmund', dortmund: 'borussia dortmund', inter: 'inter milan',
  internazionale: 'inter milan', 'ac milan': 'milan', atletico: 'atletico madrid', atleti: 'atletico madrid', bayern: 'bayern munich',
  bournemouth: 'afc bournemouth', brighton: 'brighton and hove albion', 'west brom': 'west bromwich albion', baggies: 'west bromwich albion',
  qpr: 'queens park rangers', 'sheff wed': 'sheffield wednesday', 'sheff utd': 'sheffield united', leeds: 'leeds united', newcastle: 'newcastle united',
  'west ham': 'west ham united', villa: 'aston villa', palace: 'crystal palace', emirates: 'emirates stadium', bernabeu: 'santiago bernabeu',
  one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
  thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20',
};
const COMMON = new Set(['united', 'city', 'town', 'athletic', 'rovers', 'wanderers', 'albion', 'county', 'hotspur', 'park', 'stadium', 'road', 'lane',
  'real', 'sporting', 'saint', 'manchester', 'sheffield', 'bristol', 'west', 'north', 'south', 'east', 'milan', 'madrid', 'and', 'hove', 'de', 'van', 'der', 'den', 'da', 'dos', 'sir']);

export function bzNorm(s: string): string {
  return (s ?? '').toLowerCase().replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/&/g, ' and ').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/[łđ]/g, (x) => (x === 'ł' ? 'l' : 'd'))
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').replace(/(^| )(the|fc|afc|cf)(?= |$)/g, ' ').replace(/ +/g, ' ').trim();
}
const alias = (s: string) => ALIAS[s] ?? s;

/** Is what they typed the right answer? Same rules as the server. */
export function bzMatches(answer: string, typed: string): boolean {
  const a = bzNorm(answer);
  const t = alias(bzNorm(typed));
  if (!t) return false;
  if (t === a || alias(a) === t) return true;
  if (/^[0-9]{4} [0-9]{2}$/.test(a) && (t === a.slice(2) || t === `${a.slice(0, 4)} ${a.slice(0, 2)}${a.slice(5)}`)) return true;
  if (t.length >= 4 && a.includes(' ') && a.split(' ').some((w) => w === t && !/^[0-9]+$/.test(w) && !COMMON.has(w))) return true;
  return t.includes(' ') && t.length >= 6 && ` ${a} `.includes(` ${t} `);
}

export interface QuickfireBank { questions: { id: string; prompt: string; answer: string; difficulty: string }[]; me: string; friends: { id: string; name: string }[] }
type Pick = { raw: string; correct: boolean };
type Player = { user: string; name: string; joined: number; started: number | null; finished: number | null; picks: Pick[] };
type Game = { id: string; code: string; qs: number[]; created: number; players: Player[] };

const SECONDS = 60;
const games: Game[] = [];
let made = false;
const code = () => Math.random().toString(16).slice(2, 8).toUpperCase();
function fail(m: string): never { throw new Error(m); }
const done = (p: Player, now: number) => p.finished != null || (p.started != null && now > p.started + (SECONDS + 3) * 1000);
const score = (p: Player) => p.picks.filter((x) => x.correct).length;
const state = (p: Player, now: number) => (done(p, now) ? 'done' : p.started ? 'playing' : 'waiting');

/** a run of 30: 10 easy, 12 medium, 8 hard, shuffled within each */
function run(bank: QuickfireBank): number[] {
  const pick = (d: string, n: number) => bank.questions.map((q, i) => ({ q, i })).filter((x) => x.q.difficulty === d).sort(() => Math.random() - 0.5).slice(0, n).map((x) => x.i);
  return [...pick('easy', 10), ...pick('medium', 12), ...pick('hard', 8)];
}

/** a friend plays: right on some, wrong on some, the odd skip */
function autoplay(bank: QuickfireBank, g: Game, p: Player, at: number, howMany = 12) {
  p.started = at; p.finished = at + SECONDS * 1000;
  g.qs.slice(0, howMany).forEach((qi, i) => {
    const r = (i * 7 + p.name.length) % 10;
    p.picks.push(r < 6 ? { raw: bank.questions[qi].answer, correct: true } : r < 8 ? { raw: 'No idea', correct: false } : { raw: '', correct: false });
  });
}

function seed(bank: QuickfireBank) {
  if (made) return;
  made = true;
  const now = Date.now();
  const [a, b] = bank.friends;
  const g1: Game = { id: 'demo-blitz-1', code: 'DEMO01', qs: run(bank), created: now - 26 * 3_600_000, players: [] };
  const me1: Player = { user: bank.me, name: 'You', joined: g1.created, started: null, finished: null, picks: [] };
  autoplay(bank, g1, me1, g1.created + 60_000, 14);
  const f1: Player = { user: a.id, name: a.name, joined: g1.created + 3_600_000, started: null, finished: null, picks: [] };
  autoplay(bank, g1, f1, g1.created + 3_600_000, 11);
  g1.players.push(me1, f1);
  const g2: Game = { id: 'demo-blitz-2', code: 'DEMO02', qs: run(bank), created: now - 2 * 3_600_000, players: [] };
  const f2: Player = { user: b.id, name: b.name, joined: g2.created, started: null, finished: null, picks: [] };
  autoplay(bank, g2, f2, g2.created + 60_000, 13);
  g2.players.push(f2, { user: bank.me, name: 'You', joined: now - 3_600_000, started: null, finished: null, picks: [] });
  games.push(g1, g2);
}

function view(bank: QuickfireBank, g: Game) {
  const now = Date.now();
  const me = g.players.find((p) => p.user === bank.me);
  const them = g.players.find((p) => p.user !== bank.me);
  const iDone = !!me && done(me, now);
  const themDone = !!them && done(them, now);
  const at = me?.picks.length ?? 0;
  const reach = Math.min(g.qs.length, Math.max(at, themDone ? them!.picks.length : 0));
  return {
    id: g.id, code: g.code, created_at: new Date(g.created).toISOString(), seconds: SECONDS, pool: null, mode: 'quickfire',
    players: g.players.map((p) => ({ user_id: p.user, name: p.name, me: p.user === bank.me, state: state(p, now), score: done(p, now) ? score(p) : null, guesses: null })),
    can_join: !me && g.players.length < 2,
    prompt: me?.started != null && !iDone && at < g.qs.length ? bank.questions[g.qs[at]].prompt : null,
    q_number: me?.started != null && !iDone ? at + 1 : null,
    started_at: me?.started != null ? new Date(me.started).toISOString() : null,
    server_now: new Date(now).toISOString(),
    finished: iDone, missed: null,
    review: iDone ? Array.from({ length: reach }, (_, i) => ({
      n: i + 1, prompt: bank.questions[g.qs[i]].prompt, answer: bank.questions[g.qs[i]].answer,
      me: me!.picks[i] ?? null, them: themDone ? them!.picks[i] ?? null : null,
    })) : null,
  };
}

const find = (c: unknown) => games.find((g) => g.code === String(c ?? '').toUpperCase()) ?? fail('blitz_not_found');

export function quickfireDemoRpc(bank: QuickfireBank, fn: string, a: Record<string, unknown>): unknown {
  seed(bank);
  const now = Date.now();
  switch (fn) {
    case 'blitz_create': {
      const g: Game = { id: `demo-blitz-${games.length + 1}`, code: code(), qs: run(bank), created: now, players: [] };
      g.players.push({ user: bank.me, name: 'You', joined: now, started: null, finished: null, picks: [] });
      games.push(g);
      return { id: g.id, code: g.code };
    }
    case 'blitz_view': return view(bank, find(a.p_code));
    case 'blitz_start': {
      const g = find(a.p_code);
      let me = g.players.find((p) => p.user === bank.me);
      if (!me) {
        if (g.players.length >= 2) fail('blitz_full');
        me = { user: bank.me, name: 'You', joined: now, started: null, finished: null, picks: [] };
        g.players.push(me);
      }
      me.started ??= now;
      return view(bank, g);
    }
    case 'blitz_guess': {
      const g = find(a.p_code);
      const me = g.players.find((p) => p.user === bank.me) ?? fail('blitz_not_started');
      if (!me.started) fail('blitz_not_started');
      if (done(me, now) || me.picks.length >= g.qs.length) fail('blitz_time_up');
      const raw = String(a.p_answer ?? '').trim().slice(0, 80);
      const q = bank.questions[g.qs[me.picks.length]];
      const ok = bzMatches(q.answer, raw);
      me.picks.push({ raw, correct: ok });
      const n = me.picks.length;
      if (n >= g.qs.length) me.finished = now;
      return { correct: ok, name: ok ? q.answer : null, answer: ok ? null : q.answer, empty: raw === '', score: score(me), next: n < g.qs.length ? bank.questions[g.qs[n]].prompt : null, q_number: n + 1 };
    }
    case 'blitz_finish': {
      const g = find(a.p_code);
      const me = g.players.find((p) => p.user === bank.me);
      if (me?.started && me.finished == null) me.finished = Math.min(now, me.started + SECONDS * 1000);
      if (g.players.length === 1) {
        const f = bank.friends[games.indexOf(g) % bank.friends.length];
        const p: Player = { user: f.id, name: f.name, joined: now, started: null, finished: null, picks: [] };
        g.players.push(p);
        setTimeout(() => { p.started = Date.now(); }, 2500);
        setTimeout(() => autoplay(bank, g, p, Date.now() - SECONDS * 1000, 12), 9000);
      }
      return view(bank, g);
    }
    case 'blitz_mine':
      return games.filter((g) => g.players.some((p) => p.user === bank.me)).sort((x, y) => y.created - x.created).map((g) => {
        const me = g.players.find((p) => p.user === bank.me)!;
        const o = g.players.find((p) => p.user !== bank.me);
        return {
          code: g.code, created_at: new Date(g.created).toISOString(), my_state: state(me, now), my_score: done(me, now) ? score(me) : null,
          them: o ? { name: o.name, state: state(o, now), score: done(o, now) && done(me, now) ? score(o) : null } : null,
        };
      });
    default: return fail(`unknown ${fn}`);
  }
}
