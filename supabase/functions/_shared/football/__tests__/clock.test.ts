import { bbcClockOf, bbcClocksFor, bbcEvents, bbcUrl, clockOf, clocksFor, readingOf, readingsFor, sameClub, withEspn } from '../clock';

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

describe('the score as soon as it happens (ESPN ahead of football-data)', () => {
  const scored = (status: object, h: string, a: string) => ({
    date: '2026-12-12T15:00Z',
    status,
    competitions: [{ competitors: [
      { homeAway: 'home', score: h, team: { displayName: 'Fulham', shortDisplayName: 'Fulham', abbreviation: 'FUL' } },
      { homeAway: 'away', score: a, team: { displayName: 'Brentford', shortDisplayName: 'Brentford', abbreviation: 'BRE' } },
    ] }],
  });
  const FT = { displayClock: "90'+4'", type: { name: 'STATUS_FULL_TIME', shortDetail: 'FT', completed: true } };
  const HT = { displayClock: "45'", type: { name: 'STATUS_HALFTIME', shortDetail: 'HT', completed: false } };
  const ON = { displayClock: "67'", type: { name: 'STATUS_SECOND_HALF', shortDetail: "67'", completed: false } };
  const fd = (status: string, extra: object = {}) => ({ id: 9, status, home_goals: null, away_goals: null, live_home: null, live_away: null, ...extra });

  it('reads full time, half-time and the live score (as ESPN sent it on 12 Dec 2026)', () => {
    expect(readingOf(scored(FT, '0', '2'))).toEqual({ state: 'ft', home: 0, away: 2 });
    expect(readingOf(scored(HT, '1', '0'))).toEqual({ state: 'ht', home: 1, away: 0 });
    expect(readingOf(scored(ON, '2', '2'))).toEqual({ state: 'live', home: 2, away: 2 });
  });
  it('never calls extra time, penalties or a missing score full time', () => {
    expect(readingOf(scored({ type: { name: 'STATUS_FINAL_AET', shortDetail: 'AET', completed: true } }, '2', '1'))).toBeNull();
    expect(readingOf(scored({ type: { name: 'STATUS_FINAL_PEN', shortDetail: 'FT-Pens', completed: true } }, '1', '1'))).toBeNull();
    expect(readingOf(scored({ type: { name: 'STATUS_END_OF_REGULATION', shortDetail: 'End of 90', completed: false } }, '1', '1'))).toBeNull();
    expect(readingOf(scored({ type: { name: 'STATUS_SCHEDULED', shortDetail: 'Scheduled', completed: false } }, '0', '0'))).toBeNull();
    expect(readingOf(scored(FT, '', '2'))).toBeNull();
    expect(readingOf(scored({ type: { name: 'STATUS_FULL_TIME', shortDetail: 'FT' } }, '1', '0'))).toBeNull(); // not marked completed
  });
  it('pins the reading to our match', () => {
    const ours = [{ id: 9, kickoff: '2026-12-12T15:00:00Z', home: ['Fulham FC', 'Fulham', 'FUL'], away: ['Brentford FC', 'Brentford', 'BRE'] }];
    expect(readingsFor([scored(FT, '0', '2')], ours).get(9)).toEqual({ state: 'ft', home: 0, away: 2 });
    expect(readingsFor([scored(FT, '0', '2')], [{ ...ours[0], kickoff: '2026-12-12T17:30:00Z' }]).size).toBe(0);
  });
  it('full time from ESPN finishes the match straight away, with its score', () => {
    expect(withEspn(fd('IN_PLAY', { live_home: 0, live_away: 1 }), { state: 'ft', home: 0, away: 2 })).toMatchObject({ status: 'FINISHED', home_goals: 0, away_goals: 2, live_home: null, live_away: null });
  });
  it('half-time and the live score from ESPN', () => {
    expect(withEspn(fd('IN_PLAY', { live_home: 0, live_away: 0 }), { state: 'ht', home: 1, away: 0 })).toMatchObject({ status: 'PAUSED', live_home: 1, live_away: 0, home_goals: null });
    expect(withEspn(fd('PAUSED', { live_home: 1, live_away: 0 }), { state: 'live', home: 1, away: 1 })).toMatchObject({ status: 'IN_PLAY', live_home: 1, live_away: 1 });
    expect(withEspn(fd('TIMED'), { state: 'live', home: 0, away: 0 })).toMatchObject({ status: 'IN_PLAY', live_home: 0, live_away: 0 });
  });
  it("football-data's own result always wins", () => {
    const done = fd('FINISHED', { home_goals: 1, away_goals: 2 });
    expect(withEspn(done, { state: 'ft', home: 0, away: 2 })).toBe(done);
    expect(withEspn(fd('POSTPONED'), { state: 'live', home: 0, away: 0 }).status).toBe('POSTPONED');
  });
  it('stays finished while football-data catches up, even when ESPN cannot be read', () => {
    const before = { status: 'FINISHED', home_goals: 0, away_goals: 2 };
    expect(withEspn(fd('IN_PLAY', { live_home: 0, live_away: 1 }), undefined, before)).toMatchObject({ status: 'FINISHED', home_goals: 0, away_goals: 2, live_home: null });
    expect(withEspn(fd('IN_PLAY', { live_home: 0, live_away: 1 }), { state: 'live', home: 0, away: 1 }, before).status).toBe('FINISHED');
  });
  it('nothing from ESPN: football-data as it is', () => {
    const row = fd('IN_PLAY', { live_home: 1, live_away: 0 });
    expect(withEspn(row, undefined, { status: 'IN_PLAY', home_goals: null, away_goals: null })).toBe(row);
  });
});

describe('BBC Sport: the clock when ESPN has none', () => {
  // the shape BBC sent for Man City v Chelsea, 28 minutes in (trimmed)
  const event = (over: Record<string, unknown> = {}) => ({
    status: 'MidEvent', startDateTime: '2026-12-12T17:30:00Z',
    home: { fullName: 'Manchester City', shortName: 'Man City' }, away: { fullName: 'Chelsea', shortName: 'Chelsea' },
    periodLabel: { value: "28'" }, ...over,
  });
  const body = { eventGroups: [{ secondaryGroups: [{ events: [event()] }] }] };
  const ours = [{ id: 560689, kickoff: '2026-12-12T17:30:00Z', home: ['Manchester City FC', 'Man City', 'MCI'], away: ['Chelsea FC', 'Chelsea', 'CHE'] }];

  it('reads the minute, added time and half-time', () => {
    expect(bbcClockOf(event())).toBe("28'");
    expect(bbcClockOf(event({ periodLabel: { value: "45'+2'" } }))).toBe("45'+2'");
    expect(bbcClockOf(event({ periodLabel: { value: "90+4'" } }))).toBe("90'+4'");
    expect(bbcClockOf(event({ periodLabel: { value: 'HT' } }))).toBe('HT');
  });

  it('never guesses: not on, or a label it does not know, gives no clock', () => {
    expect(bbcClockOf(event({ status: 'PostEvent', periodLabel: { value: 'FT' } }))).toBeNull();
    expect(bbcClockOf(event({ status: 'PreEvent', periodLabel: { value: '17:30' } }))).toBeNull();
    expect(bbcClockOf(event({ periodLabel: { value: '28' } }))).toBeNull();
    expect(bbcClockOf(event({ periodLabel: { value: 'Pens' } }))).toBeNull();
  });

  it('pins BBC matches to ours by kick-off and clubs (the right way round)', () => {
    expect(bbcClocksFor(bbcEvents(body), ours).get(560689)).toBe("28'");
    const swapped = { eventGroups: [{ events: [event({ home: { fullName: 'Chelsea' }, away: { fullName: 'Manchester City' } })] }] };
    expect(bbcClocksFor(bbcEvents(swapped), ours).size).toBe(0);
    expect(bbcClocksFor(bbcEvents({ eventGroups: [{ events: [event({ startDateTime: '2026-12-12T15:00:00Z' })] }] }), ours).size).toBe(0);
  });

  it('asks for the right competition and day', () => {
    expect(bbcUrl('PL', '2026-12-12')).toContain('tournament%3Apremier-league');
    expect(bbcUrl('CL', '2026-12-12')).toContain('selectedStartDate=2026-12-12');
  });
});
