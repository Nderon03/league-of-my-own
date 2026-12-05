import plTeams from './fixtures/pl-teams.json';
import clTeams from './fixtures/cl-teams.json';
import plMatches from './fixtures/pl-matches.json';
import { clResults, lockTime, matchRow, ninetyMinutes, playerRows, plResults, rankMap, seasonOver, teamRow, topScorers } from '../feed';
import { coloursFor, inkOn, parseClubColours, sameClub } from '../colours';

describe('teams', () => {
  it('every Premier League and Champions League club gets readable colours and a friendly name', () => {
    for (const t of [...plTeams.teams, ...clTeams.teams]) {
      const r = teamRow(t);
      expect(r.primary_color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(r.secondary_color).toMatch(/^#[0-9A-F]{6}$/i);
      expect(r.short_name.length).toBeGreaterThan(1);
    }
    const byTla = Object.fromEntries(plTeams.teams.map((t) => [t.tla, teamRow(t)]));
    expect(byTla.ARS).toMatchObject({ short_name: 'Arsenal', primary_color: '#EF0107' });
    expect(byTla.BHA.short_name).toBe('Brighton');
    expect(byTla.AVL.primary_color).toBe('#670E36');
  });

  it('hand-picked colours only apply when the name agrees (a wrong id never paints the wrong club)', () => {
    expect(sameClub('Atlético', 'Club Atlético de Madrid')).toBe(true);
    expect(sameClub('Bodø/Glimt', 'FK Bodø/Glimt')).toBe(true);
    expect(coloursFor(57, ['Some Other Club'], 'Green / White')).toEqual({ primary: '#008A3E', secondary: '#FFFFFF' });
    expect(parseClubColours('Claret / Sky Blue')).toEqual({ primary: '#7A263A', secondary: '#6CABDD' });
    expect(parseClubColours(null).primary).toMatch(/^#/);
  });

  it('text is dark on light shirts and white on dark ones', () => {
    expect(inkOn('#FFFFFF')).toBe('#111111');
    expect(inkOn('#FDE100')).toBe('#111111');
    expect(inkOn('#034694')).toBe('#FFFFFF');
    expect(inkOn('#670E36')).toBe('#FFFFFF');
  });

  it('squads come with positions, so only keepers can be picked for clean sheets', () => {
    const rows = playerRows(plTeams.teams[0]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((p) => ['Goalkeeper', 'Defence', 'Midfield', 'Offence', null].includes(p.position))).toBe(true);
  });
});

describe('matches', () => {
  it('only a finished match has a result; the 380-game season maps cleanly', () => {
    const rows = plMatches.matches.map((m) => matchRow(m, 'PL', 2026));
    expect(rows).toHaveLength(380);
    for (const r of rows) {
      if (r.status === 'FINISHED') expect([r.home_goals, r.away_goals].every((g) => Number.isInteger(g))).toBe(true);
      else expect([r.home_goals, r.away_goals]).toEqual([null, null]);
    }
    const live = matchRow({ ...plMatches.matches[0], status: 'IN_PLAY', score: { duration: 'REGULAR', fullTime: { home: 1, away: 0 } } }, 'PL', 2026);
    expect(live.home_goals).toBeNull();
    expect([live.live_home, live.live_away]).toEqual([1, 0]);
    expect(rows.every((r) => r.status === 'IN_PLAY' || (r.live_home === null && r.live_away === null))).toBe(true);
  });

  it('keeps the half-time score once a match is over, and reads table positions', () => {
    const done = matchRow({ ...plMatches.matches[0], status: 'FINISHED', score: { duration: 'REGULAR', fullTime: { home: 2, away: 2 }, halfTime: { home: 0, away: 1 } } }, 'PL', 2026);
    expect([done.ht_home, done.ht_away]).toEqual([0, 1]);
    const live = matchRow({ ...plMatches.matches[0], status: 'PAUSED', score: { duration: 'REGULAR', fullTime: { home: 0, away: 1 }, halfTime: { home: 0, away: 1 } } }, 'PL', 2026);
    expect([live.ht_home, live.ht_away]).toEqual([null, null]);
    expect(rankMap({ standings: [
      { type: 'TOTAL', table: [{ position: 1, team: { id: 57 } }, { position: 2, team: { id: 65 } }] },
      { type: 'HOME', table: [{ position: 1, team: { id: 65 } }] },
    ] })).toEqual({ '57': 1, '65': 2 });
    expect(rankMap(null)).toEqual({});
  });

  it('extra time and penalties never count: the 90-minute score does', () => {
    expect(ninetyMinutes({ duration: 'REGULAR', fullTime: { home: 2, away: 1 } })).toEqual({ home: 2, away: 1 });
    expect(ninetyMinutes({ duration: 'EXTRA_TIME', fullTime: { home: 2, away: 1 }, regularTime: { home: 1, away: 1 } })).toEqual({ home: 1, away: 1 });
    expect(ninetyMinutes({ duration: 'PENALTY_SHOOTOUT', fullTime: { home: 1, away: 1 }, regularTime: { home: 1, away: 1 }, penalties: { home: 4, away: 3 } })).toEqual({ home: 1, away: 1 });
  });
});

describe('season predictions', () => {
  const now = Date.parse('2026-12-04T12:00:00Z');
  const kickoffs = plMatches.matches.map((m) => m.utcDate);

  it("lock at the first kick-off on New Year's Day (20:00 this season)", () => {
    expect(lockTime(kickoffs, '2027-01-01', '2027-01-01T12:30:00Z', now)).toBe('2027-01-01T20:00:00.000Z');
    expect(lockTime([], '2027-01-01', '2027-01-01T12:30:00Z', now)).toBe('2027-01-01T23:59:00.000Z');
  });

  it('never move once the lock has passed', () => {
    const after = Date.parse('2027-01-02T00:00:00Z');
    expect(lockTime(kickoffs, '2027-01-01', '2027-01-01T20:00:00Z', after)).toBe('2027-01-01T20:00:00Z');
  });

  it('the season is only over when every match is played', () => {
    expect(seasonOver(plMatches.matches)).toBe(false);
    expect(seasonOver(plMatches.matches.map((m) => ({ ...m, status: 'FINISHED' })))).toBe(true);
    expect(seasonOver([])).toBe(false);
  });

  it('ties at the top all count; nobody wins with zero', () => {
    const s = (id: number, goals: number, assists?: number) => ({ player: { id }, goals, assists });
    expect(topScorers([s(1, 20), s(2, 20), s(3, 19)])).toEqual([1, 2]);
    expect(topScorers([s(1, 0)])).toEqual([]);
  });

  it('Premier League: champions, top four and the bottom three from the final table', () => {
    const table = Array.from({ length: 20 }, (_, i) => ({ position: i + 1, team: { id: 100 + i } }));
    const r = plResults({ standings: [{ type: 'TOTAL', table: [...table].reverse() }] }, [{ player: { id: 9 }, goals: 25, assists: 3 }, { player: { id: 8 }, goals: 10, assists: 14 }]);
    expect(r).toEqual({ champion: [100], top_four: [100, 101, 102, 103], relegated: [117, 118, 119], top_scorer: [9], top_assists: [8] });
    expect(plResults({ standings: [] }, [])).toEqual({});
  });

  it('Champions League: the final decides winners (penalties count here) and finalists', () => {
    const final = { stage: 'FINAL', status: 'FINISHED', homeTeam: { id: 5 }, awayTeam: { id: 86 }, score: { winner: 'AWAY_TEAM', duration: 'PENALTY_SHOOTOUT' } };
    expect(clResults([final], [])).toMatchObject({ champion: [86], finalists: [5, 86] });
    expect(clResults([{ ...final, status: 'TIMED' }], [])).toEqual({});
  });
});
