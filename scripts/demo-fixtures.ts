/**
 * Bakes src/demo/fixtures.json for DEMO MODE from saved football-data.org responses (a folder of
 * the JSON the Autopilot fetches), using the Autopilot's own row builders, so the demo shows real
 * fixtures and real results — never invented ones.
 *   npx tsx scripts/demo-fixtures.ts <folder>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { matchRow, playerRows, teamRow } from '../supabase/functions/_shared/football/feed.ts';

const dir = process.argv[2];
if (!dir) { console.error('usage: tsx scripts/demo-fixtures.ts <folder>'); process.exit(1); }
const read = (f: string) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
const out = { competitions: [] as unknown[], teams: new Map<number, unknown>(), team_competitions: [] as unknown[], players: [] as unknown[], matches: [] as unknown[] };
for (const comp of ['PL', 'CL'] as const) {
  const teams = read(`competitions_${comp}_teams_season_2026.json`);
  const matches = read(`competitions_${comp}_matches_season_2026.json`);
  const season = teams.season;
  out.competitions.push({
    id: comp, name: comp === 'PL' ? 'Premier League' : 'UEFA Champions League', season: 2026,
    starts_on: season.startDate, ends_on: season.endDate, picks_lock_at: '2027-01-01T20:00:00Z', current_matchday: season.currentMatchday, season_settled_at: null,
  });
  for (const t of teams.teams) {
    out.teams.set(t.id, teamRow(t));
    out.team_competitions.push({ team_id: t.id, competition_id: comp });
    for (const p of playerRows(t)) if (!out.players.some((x) => (x as { id: number }).id === p.id)) out.players.push(p);
  }
  for (const m of matches.matches) out.matches.push(matchRow(m, comp, 2026));
}
writeFileSync('src/demo/fixtures.json', JSON.stringify({ ...out, teams: [...out.teams.values()] }));
console.log(`fixtures: ${out.teams.size} clubs, ${out.players.length} players, ${out.matches.length} matches`);
