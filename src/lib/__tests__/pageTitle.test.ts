import { pageTitle } from '@/lib/pageTitle';

describe('pageTitle', () => {
  it('names the page and the app', () => {
    expect(pageTitle('/')).toBe('Matchday · League of My Own');
    expect(pageTitle('/groups')).toBe('Tables · League of My Own');
    expect(pageTitle('/friends?x=1')).toBe('Friends · League of My Own');
  });
  it('falls back to the app name', () => {
    expect(pageTitle('/nowhere')).toBe('League of My Own');
    expect(pageTitle('')).toBe('Matchday · League of My Own');
  });
});
