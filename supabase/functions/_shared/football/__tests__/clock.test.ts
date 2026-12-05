import { clockOf, clocksFor, sameClub } from '../clock';

const ev = (date: string, home: [string, string, string], away: [string, string, string], status: object) => ({
  date,
  status,
  competitions: [{ competitors: [
    { homeAway: 'home', team: { displayName: home[0], shortDisplayName: home[1], abbreviation: home[2] } },
    { homeAway: 'away', team: { displayName: away[0], shortDisplayName: away[1], abbreviation: away[2] } },
  ] }],
});
const live = (clock: string, name = 'STATUS_SECOND_HALF') => ({ displayClock: clock, type: { name, shortDetail: clock } });

describe('the real match clock', () => {
  it('reads the minute, added time and half-time', () => {
    expect(clockOf(live("68'"))).toBe("68'");
    expect(clockOf(live("45'+2'", 'STATUS_FIRST_HALF'))).toBe("45'+2'");
    expect(clockOf(live("90'+4'"))).toBe("90'+4'");
    expect(clockOf({ displayClock: "45'", type: { name: 'STATUS_HALFTIME', shortDetail: 'HT' } })).toBe('HT');
  });
  it('never makes one up', () => {
    expect(clockOf({ displayClock: "0'", type: { name: 'STATUS_SCHEDULED', shortDetail: 'Scheduled' } })).toBeNull();
    expect(clockOf({ displayClock: '', type: { name: 'STATUS_SECOND_HALF' } })).toBeNull();
    expect(clockOf({ type: { name: 'STATUS_FULL_TIME', shortDetail: 'FT' } })).toBeNull();
    expect(clockOf(undefined)).toBeNull();
  });
  it('shows a delay or suspension as it is', () => {
    expect(clockOf({ type: { name: 'STATUS_DELAYED', shortDetail: 'Delayed' } })).toBe('Delayed');
  });
  it('matches clubs by their different names', () => {
    expect(sameClub(['Brighton & Hove Albion FC', 'Brighton', 'BHA'], ['Brighton & Hove Albion', 'Brighton', 'BHA'])).toBe(true);
    expect(sameClub(['Nottingham Forest FC', "Nott'm Forest", 'NOT'], ['Nottingham Forest', 'Nottm Forest', 'NFO'])).toBe(true);
    expect(sameClub(['Manchester United FC', 'Man Utd', 'MUN'], ['Manchester United', 'Man Utd', 'MAN'])).toBe(true);
    expect(sameClub(['Manchester United FC', 'Man Utd', 'MUN'], ['Manchester City', 'Man City', 'MNC'])).toBe(false);
    expect(sameClub(['FC Internazionale Milano', 'Inter', 'INT'], ['Internazionale', 'Inter Milan', 'INT'])).toBe(true);
    expect(sameClub(['Real Madrid CF', 'Real Madrid', 'RMA'], ['Real Betis', 'Betis', 'BET'])).toBe(false);
  });
  it('pins each ESPN game to exactly one of ours, home and away the right way round', () => {
    const ours = [
      { id: 1, kickoff: '2026-12-05T12:30:00Z', home: ['Chelsea FC', 'Chelsea', 'CHE'], away: ['Liverpool FC', 'Liverpool', 'LIV'] },
      { id: 2, kickoff: '2026-12-05T15:00:00Z', home: ['Manchester United FC', 'Man Utd', 'MUN'], away: ['Coventry City FC', 'Coventry', 'COV'] },
      { id: 3, kickoff: '2026-12-05T15:00:00Z', home: ['Aston Villa FC', 'Aston Villa', 'AVL'], away: ['Crystal Palace FC', 'Crystal Palace', 'CRY'] },
    ];
    const got = clocksFor([
      ev('2026-12-05T12:30Z', ['Chelsea', 'Chelsea', 'CHE'], ['Liverpool', 'Liverpool', 'LIV'], live("68'")),
      ev('2026-12-05T15:00Z', ['Manchester United', 'Man Utd', 'MAN'], ['Coventry City', 'Coventry', 'COV'], { displayClock: "45'", type: { name: 'STATUS_HALFTIME' } }),
      ev('2026-12-05T15:00Z', ['Crystal Palace', 'C Palace', 'CRY'], ['Aston Villa', 'Aston Villa', 'AVL'], live("12'")), // wrong way round
      ev('2026-12-05T17:30Z', ['Chelsea', 'Chelsea', 'CHE'], ['Liverpool', 'Liverpool', 'LIV'], live("3'")), // different kick-off
    ], ours);
    expect([...got.entries()]).toEqual([[1, "68'"], [2, 'HT']]);
  });
  it('matches the real club names from both feeds', () => {
    const pairs: [string[], string[]][] = [
      [['ŠK Slovan Bratislava', 'Slovan Bratislava', 'SBA'], ['Slovan Bratislava', 'S Bratislava', 'SLO']],
      [['FK Shakhtar Donetsk', 'Shakhtar', 'SHD'], ['Shakhtar Donetsk', 'Shakhtar', 'SHK']],
      [['Real Betis Balompié', 'Real Betis', 'BET'], ['Real Betis', 'Betis', 'BET']],
      [['FK Bodø/Glimt', 'Bodø/Glimt', 'FK'], ['Bodo/Glimt', 'Bodo/Glimt', 'BOD']],
      [['Racing Club de Lens', 'RC Lens', 'RCL'], ['Lens', 'Lens', 'LENS']],
      [['Fenerbahçe SK', 'Fenerbahçe', 'FEN'], ['Fenerbahce', 'Fenerbahce', 'FEN']],
      [['Club Atlético de Madrid', 'Atlético', 'ATL'], ['Atlético Madrid', 'Atlético', 'ATM']],
      [["Nottingham Forest FC", "Nott'm Forest", 'NOT'], ['Nottingham Forest', 'Nottm Forest', 'NFO']],
      [['Hull City AFC', 'Hull City', 'HUL'], ['Hull City', 'Hull', 'HUL']],
      [['FC Internazionale Milano', 'Inter', 'INT'], ['Internazionale', 'Inter Milan', 'INT']],
    ];
    for (const [a, b] of pairs) expect([a[0], sameClub(a, b)]).toEqual([a[0], true]);
  });
});
