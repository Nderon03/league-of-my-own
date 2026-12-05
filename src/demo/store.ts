/**
 * DEMO MODE (EXPO_PUBLIC_DEMO=1): the whole app runs against an in-memory copy of the database, so
 * it can be tried before a Supabase project exists. Nothing leaves the device.
 *
 * Real football, made-up players: the 2026/27 Premier League and Champions League — clubs, squads,
 * fixtures and the real results so far — baked from the feed by scripts/demo-fixtures.ts. The five
 * friends' predictions are made up. No result is ever invented, except by "Simulate a matchday"
 * in the gaffer's office, which only plays out the next Premier League round in this browser tab.
 */
import FIXTURES from './fixtures.json';
import { weekOf } from '../lib/battles';
import { BANK } from '../../scripts/top-bins/bank';

type Row = Record<string, unknown>;
export const ME = '00000000-0000-4000-8000-000000000001';
let n = 0;
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`;

// a fixed random sequence, so the demo looks the same every time
let seed = 20262027;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

export const db: Record<string, Row[]> = {
  profiles: [], competitions: [...FIXTURES.competitions] as Row[], teams: FIXTURES.teams as Row[], team_competitions: FIXTURES.team_competitions as Row[],
  players: FIXTURES.players as Row[], matches: FIXTURES.matches.map((m) => ({ ...m })) as Row[],
  predictions: [], pick_categories: [], season_picks: [], season_results: [], groups: [], memberships: [], friendships: [], battles: [], autopilot_runs: [],
  tb_questions: [], tb_days: [], tb_plays: [],
};

// ── the season categories (as in the migration) ─────────────────────────────────────────────────
([
  ['PL', 'champion', 'Champions', 'team', 1, 15], ['PL', 'top_four', 'Top four', 'team', 4, 5], ['PL', 'relegated', 'Relegated', 'team', 3, 6],
  ['PL', 'top_scorer', 'Top scorer', 'player', 1, 12], ['PL', 'top_assists', 'Most assists', 'player', 1, 10], ['PL', 'golden_glove', 'Most clean sheets', 'keeper', 1, 10],
  ['PL', 'most_reds', 'Most red cards', 'team', 1, 8],
  ['CL', 'champion', 'Winners', 'team', 1, 15], ['CL', 'finalists', 'Finalists', 'team', 2, 6], ['CL', 'top_scorer', 'Top scorer', 'player', 1, 12], ['CL', 'top_assists', 'Most assists', 'player', 1, 10],
] as const).forEach(([competition_id, key, label, kind, slots, points], i) => db.pick_categories.push({ competition_id, key, label, kind, slots, points, sort: i }));

// ── made-up players ────────────────────────────────────────────────────────────────────────────
const NAMES = ['You', 'Priya', 'Tom', 'Zara', 'Marco', 'Lena'];
const PEOPLE = [ME, ...NAMES.slice(1).map(() => id())];
const CARDS = [
  { kit: 'royal', crest: 'stripes', shirt_number: 9, tagline: null, card_art: 'shirt', card_pattern: 'pitch', card_effect: 'none', card_title: null, showcase: [] },
  { kit: 'claret', crest: 'hoops', shirt_number: 8, tagline: 'Called it in August', card_art: 'crest', card_pattern: 'terrace', card_effect: 'shimmer', card_title: 'top_bins', showcase: ['sniper', 'regular'] },
  { kit: 'sky', crest: 'halves', shirt_number: 4, tagline: 'Bore draw merchant', card_art: 'shirt', card_pattern: 'chalk', card_effect: 'rain', card_title: 'bore_draw', showcase: ['draws'] },
  { kit: 'tangerine', crest: 'sash', shirt_number: 11, tagline: 'Away days', card_art: 'trophy', card_pattern: 'lights', card_effect: 'flares', card_title: 'giant_killer', showcase: ['upset', 'streak'] },
  { kit: 'forest', crest: 'chevron', shirt_number: 6, tagline: null, card_art: 'crest', card_pattern: 'net', card_effect: 'none', card_title: null, showcase: ['regular'] },
  { kit: 'midnight', crest: 'stars', shirt_number: 10, tagline: 'Champions League nights', card_art: 'shirt', card_pattern: 'starball', card_effect: 'sweep', card_title: 'european_royalty', showcase: ['europe'] },
];
const ARSENAL = 57, LIVERPOOL = 64, CITY = 65, CHELSEA = 61, SPURS = 73, VILLA = 58;
const FAVS = [null, ARSENAL, CITY, LIVERPOOL, VILLA, CHELSEA];
NAMES.forEach((name, i) => db.profiles.push({
  id: PEOPLE[i], display_name: name, username: name.toLowerCase() + (i ? '' : '_demo'), is_admin: i === 0, name_set: true, push_token: null,
  created_at: '2026-08-01T10:00:00Z', fav_team: FAVS[i], ...CARDS[i],
}));
// everyone else in "the world", so the global table isn't just your mates
const STRANGERS = ['Dev', 'Hannah', 'Kofi', 'Sophie', 'Luca', 'Aisha', 'Ben', 'Ines'].map((name) => {
  const pid = id();
  db.profiles.push({ id: pid, display_name: name, username: name.toLowerCase() + '_' + (pid.slice(-3)), is_admin: false, name_set: true, push_token: null, created_at: '2026-08-10T10:00:00Z', fav_team: null, ...CARDS[4], card_title: null, showcase: [] });
  return pid;
});

// a group, friends, a pending request
const group = { id: id(), name: 'Sunday League Legends', invite_code: 'TOPBIN', created_by: PEOPLE[1], created_at: '2026-08-05T19:00:00Z' };
db.groups.push(group);
PEOPLE.forEach((u, i) => db.memberships.push({ group_id: group.id, user_id: u, role: i === 1 ? 'owner' : 'member', joined_at: '2026-08-05T19:00:00Z', left_at: null }));
const pair = (a: string, b: string) => [a, b].sort();
for (const f of PEOPLE.slice(1, 4)) { const [user_a, user_b] = pair(ME, f); db.friendships.push({ user_a, user_b, requested_by: f, status: 'accepted', created_at: '2026-08-06T10:00:00Z' }); }
// weekly battles in the last few weeks (none yet this week: pick one)
[3, 2, 1].forEach((back, i) => {
  const [user_a, user_b] = pair(ME, PEOPLE[1 + (i % 2)]);
  db.battles.push({ week: weekOf(new Date(Date.now() - back * 7 * 86_400_000).toISOString()), user_a, user_b, started_by: i % 2 ? ME : PEOPLE[1 + (i % 2)], created_at: new Date().toISOString() });
});
{ const [user_a, user_b] = pair(ME, STRANGERS[0]); db.friendships.push({ user_a, user_b, requested_by: STRANGERS[0], status: 'pending', created_at: '2026-12-01T10:00:00Z' }); }

// ── predictions: made-up guesses on every played and upcoming match ─────────────────────────────
const SCORES = [[1, 0], [2, 1], [1, 1], [2, 0], [0, 0], [0, 1], [1, 2], [3, 1], [2, 2], [0, 2], [3, 0], [1, 3]];
const now = Date.now();
for (const m of db.matches) {
  if (m.home_team_id == null || m.away_team_id == null) continue;
  const kick = Date.parse(m.kickoff as string);
  if (kick > now + 10 * 86_400_000) continue;
  for (const u of [...PEOPLE, ...STRANGERS]) {
    // you've predicted the past and some of this week; the others mostly everything
    if (u === ME && kick > now && rand() < 0.6) continue;
    if (u !== ME && rand() < 0.12) continue;
    const real = m.home_goals != null && rand() < 0.22 ? [m.home_goals as number, m.away_goals as number] : pick(SCORES);
    db.predictions.push({ user_id: u, match_id: m.id, home: real[0], away: real[1], predicted_at: new Date(kick - 86_400_000).toISOString() });
  }
}

// ── season picks: the others' (hidden until the lock, as in the real thing) and a few of yours ──
const plTeams = db.team_competitions.filter((t) => t.competition_id === 'PL').map((t) => t.team_id as number);
const clTeams = db.team_competitions.filter((t) => t.competition_id === 'CL').map((t) => t.team_id as number);
const plPlayers = db.players.filter((p) => plTeams.includes(p.team_id as number) && p.position !== 'Goalkeeper').map((p) => p.id as number);
for (const u of PEOPLE) {
  const mine = u === ME;
  const add = (competition_id: string, category: string, slot: number, choice: number) => db.season_picks.push({ user_id: u, competition_id, category, slot, choice, picked_at: '2026-09-01T10:00:00Z' });
  add('PL', 'champion', 1, pick([ARSENAL, LIVERPOOL, CITY]));
  if (mine) continue; // leave the rest for you to fill in
  [ARSENAL, LIVERPOOL, CITY, pick([CHELSEA, SPURS, VILLA])].forEach((t, i) => add('PL', 'top_four', i + 1, t));
  add('PL', 'top_scorer', 1, pick(plPlayers));
  add('CL', 'champion', 1, pick(clTeams));
}

// ── TOP BINS: the real bank ─────────────────────────────────────────────────────────────────────
BANK.forEach((q) => db.tb_questions.push({ id: id(), ...q, source_url: q.source, active: true, last_used: null }));
// the others have played today already
export const tbToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

db.autopilot_runs.push({ id: 1, ran_at: new Date(now - 6 * 60_000).toISOString(), ok: true, log: ['demo mode: fixtures and results from the feed, baked in', 'PL: 380 matches · CL: 144 matches'] });

/** Demo only: play out the next Premier League round with made-up scores, marked as finished. */
export function simulateMatchday(): string {
  const next = db.matches
    .filter((m) => m.competition_id === 'PL' && m.status !== 'FINISHED')
    .sort((a, b) => Date.parse(a.kickoff as string) - Date.parse(b.kickoff as string))[0];
  if (!next) return 'Nothing left to play';
  const md = next.matchday;
  const round = db.matches.filter((m) => m.competition_id === 'PL' && m.matchday === md && m.status !== 'FINISHED');
  const t = Date.now();
  round.forEach((m, i) => Object.assign(m, { status: 'FINISHED', home_goals: pick([0, 1, 1, 2, 2, 3]), away_goals: pick([0, 0, 1, 1, 2]), kickoff: new Date(t - (round.length - i) * 3_600_000).toISOString() }));
  return `Simulated matchday ${md}: ${round.length} games with made-up scores`;
}

export const demoSession = { access_token: 'demo', refresh_token: 'demo', expires_in: 3600, token_type: 'bearer', user: { id: ME, email: 'demo@leagueofmyown.app' } };
export { id as newId };

// ── bonuses: table positions on upcoming matches, a derby, a bold call ─────────────────────────
db.derbies = [];
db.live_calls = [];
{
  const upcoming = db.matches.filter((m) => m.competition_id === 'PL' && Date.parse(m.kickoff as string) > now && m.home_team_id != null).slice(0, 10);
  upcoming.forEach((m, i) => { m.home_rank = [17, 3, 9, 14, 2, 11, 19, 6, 8, 12][i]; m.away_rank = [2, 6, 10, 4, 15, 12, 1, 7, 18, 5][i]; });
  const d = upcoming[1];
  if (d) db.derbies.push({ team_a: Math.min(d.home_team_id as number, d.away_team_id as number), team_b: Math.max(d.home_team_id as number, d.away_team_id as number), name: 'Demo derby' });
  const mine = db.predictions.find((p) => p.user_id === ME && upcoming.some((m) => m.id === p.match_id));
  if (mine) mine.bold = true;
}
