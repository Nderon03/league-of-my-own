/**
 * The social layer, all worked out from settled scores (pure functions, see __tests__/social.test.ts):
 *  - rivals: one from your groups and one from the whole world, picked at random but kept for the season
 *  - streaks: matchdays played in a row
 *  - season awards for a group, once the season is over
 */
import { matchPoints, matchdayKey, type Scored } from './progress';

// ── Rivals ──────────────────────────────────────────────────────────────────────────────────
/** A stable 32-bit hash (FNV-1a): the same inputs always pick the same rival. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Random but stable: each candidate gets a score from (season, you, them) and the lowest wins.
 * Someone joining later only takes the spot if they happen to score lower, so your rival doesn't
 * change every time a new player signs up — and it's a fresh draw every season.
 */
function draw(seed: string, me: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    if (c === me) continue;
    const s = hash(`${seed}|${me}|${c}`);
    if (s < bestScore) { bestScore = s; best = c; }
  }
  return best;
}

export interface Rivals { group: string | null; world: string | null }

/**
 * One rival from your groups, one from everyone playing this season. The world rival is someone
 * you don't share a group with when possible (a stranger to chase); never the same person twice.
 */
export function pickRivals(seed: string, me: string, groupMates: string[], worldPlayers: string[]): Rivals {
  const group = draw(`${seed}|group`, me, [...new Set(groupMates)]);
  const mates = new Set(groupMates);
  const strangers = worldPlayers.filter((u) => !mates.has(u) && u !== group);
  const world = draw(`${seed}|world`, me, strangers.length ? strangers : worldPlayers.filter((u) => u !== group));
  return { group, world };
}

// ── Streaks ─────────────────────────────────────────────────────────────────────────────────
export interface Streak { current: number; best: number }

/**
 * Matchdays played in a row. `finished` is every finished matchday in order (oldest first, keys from
 * matchdayKey); a matchday counts if you predicted any match in it. Miss one and it starts again.
 */
export function streakFor(rows: Pick<Scored, 'competition_id' | 'season' | 'matchday'>[], finished: string[]): Streak {
  const played = new Set(rows.filter((r) => r.matchday !== null).map(matchdayKey));
  let best = 0;
  let run = 0;
  // only matchdays of competitions you play count: skipping the Champions League entirely isn't a miss
  const comps = new Set(rows.map((r) => r.competition_id));
  for (const k of finished) {
    if (!comps.has(k.split('-')[0])) continue;
    run = played.has(k) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

// ── Season awards (per group) ───────────────────────────────────────────────────────────────
export interface Award { key: string; title: string; icon: string; blurb: string; winners: string[]; value: string }

/**
 * A group's season in awards. `rows`: each member's settled predictions for the competition.
 * `table`: the group's final points (matches + season predictions), so the Champion and the
 * Wooden Spoon always agree with the table. Ties share; an award nobody earned is left out.
 */
export function seasonAwards(rows: Map<string, Scored[]>, table?: Map<string, number>): Award[] {
  const players = [...rows.entries()].map(([user, rs]) => {
    const pts = rs.map((r) => matchPoints(r.ph, r.pa, r.h, r.a));
    return {
      user,
      points: table?.get(user) ?? pts.reduce((a, b) => a + b, 0),
      matches: rs.length,
      exact: pts.filter((p) => p === 5).length,
      draws: rs.filter((r) => r.h === r.a && r.ph === r.pa).length,
      goals: rs.reduce((n, r) => n + r.ph + r.pa, 0) / Math.max(1, rs.length),
      hit: rs.length ? pts.filter((p) => p > 0).length / rs.length : 0,
    };
  });
  if (!players.length) return [];
  const most = Math.max(...players.map((p) => p.matches));
  const regulars = players.filter((p) => p.matches * 2 >= most);
  const top = (list: typeof players, score: (p: (typeof players)[number]) => number, lowest = false) => {
    if (!list.length) return { winners: [] as string[], value: 0 };
    const v = lowest ? Math.min(...list.map(score)) : Math.max(...list.map(score));
    return { winners: list.filter((p) => score(p) === v).map((p) => p.user), value: v };
  };
  const out: Award[] = [];
  const add = (key: string, title: string, icon: string, blurb: string, r: { winners: string[]; value: number }, value: string, needsValue = true) => {
    if (!r.winners.length || (needsValue && r.value <= 0)) return;
    out.push({ key, title, icon, blurb, winners: r.winners, value });
  };
  const champ = top(players, (p) => p.points);
  add('champion', 'Champions', 'trophy', 'Most points all season', champ, `${champ.value} pts`, false);
  const ex = top(players, (p) => p.exact);
  add('golden_boot', 'Golden Boot', 'locate', 'Most exact scores', ex, `${ex.value} exact`);
  const dr = top(players, (p) => p.draws);
  add('draws', 'Bore Draw Oracle', 'remove-circle', 'Most draws called', dr, `${dr.value} draws`);
  const sharp = top(regulars, (p) => Math.round(p.hit * 100));
  add('sharp', 'Sharpshooter', 'analytics', 'Best hit rate (half the season or more)', sharp, `${sharp.value}% right`);
  const gung = top(regulars, (p) => Math.round(p.goals * 10));
  add('gung_ho', 'Gung-Ho', 'football', 'Most goals predicted per game', gung, `${(gung.value / 10).toFixed(1)} a game`);
  if (regulars.length >= 3) {
    const spoon = top(regulars.filter((p) => !champ.winners.includes(p.user)), (p) => p.points, true);
    add('spoon', 'Wooden Spoon', 'restaurant', 'Fewest points among the regulars', spoon, `${spoon.value} pts`, false);
  }
  return out;
}
