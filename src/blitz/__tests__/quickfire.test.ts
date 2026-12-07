import { bzMatches } from '../quickfireDemo';

// the same checks the server's own test runs (tests/db/blitz.test.ts), so the demo behaves the same
test('typed answers are matched kindly, but not too kindly', () => {
  const yes: [string, string][] = [
    ['Leicester City', 'leicester'], ['Manchester United', 'Man Utd'], ['Tottenham Hotspur', 'Spurs'], ['Sergio Agüero', 'aguero'],
    ['Ole Gunnar Solskjær', 'Solskjaer'], ['Ole Gunnar Solskjær', 'gunnar solskjaer'], ['Inter Milan', 'Inter'], ['AFC Bournemouth', 'Bournemouth'],
    ['Brighton & Hove Albion', 'Brighton and Hove Albion'], ['St James’ Park', "St. James' Park"], ['4–0', '4-0'], ['8', 'eight'],
    ['2006–07', '2006/07'], ['2006–07', '06-07'], ['Atlético Madrid', 'atletico'], ['Paris Saint-Germain', 'PSG'], ['Arsenal', ' arsenal fc '],
  ];
  for (const [a, t] of yes) expect([a, t, bzMatches(a, t)]).toEqual([a, t, true]);
  const no: [string, string][] = [
    ['Manchester United', 'united'], ['Manchester United', 'manchester'], ['Manchester City', 'Manchester United'], ['Real Madrid', 'madrid'],
    ['4–0', '4'], ['36', '3'], ['Arsenal', ''], ['Inter Milan', 'milan'], ['Harry Kane', 'har'], ['2006–07', '2007'],
  ];
  for (const [a, t] of no) expect([a, t, bzMatches(a, t)]).toEqual([a, t, false]);
});
