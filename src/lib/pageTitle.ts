/** The browser tab's title for a page: "Season · League of My Own". */
export const APP_NAME = 'League of My Own';

const PAGES: Record<string, string> = {
  '': 'Matchday',
  'season': 'Season',
  'top-bins': 'Top Bins',
  'groups': 'Tables',
  'me': 'Me',
  'admin': 'Admin',
  'forgot-password': 'Reset password',
  'reset-password': 'New password',
  'friends': 'Friends',
  'group': 'Group',
  'join': 'Join group',
  'match': 'Match',
  'player': 'Player',
  'sign-in': 'Sign in',
  'sign-up': 'Sign up',
};

export function pageTitle(pathname: string): string {
  const first = (pathname ?? '').split('?')[0].split('/').filter(Boolean)[0] ?? '';
  const page = PAGES[first];
  return page ? `${page} · ${APP_NAME}` : APP_NAME;
}
