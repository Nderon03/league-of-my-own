/**
 * LEAGUE OF MY OWN design tokens. Matchday under the floodlights: a deep royal purple, electric
 * green for everything good (a right result, saved, live), hot pink for the big moments (an exact
 * score), gold for trophies. The Champions League screens swap to midnight navy and silver stars
 * (see COMP_THEME). Contrast checked for body text ≥ 4.5:1.
 */
export const c = {
  bg: '#12061A',
  surface: '#1C0D26',
  surfaceAlt: '#251334',
  raised: '#2F1A40',
  border: 'rgba(245,240,250,0.09)',
  borderStrong: 'rgba(245,240,250,0.18)',

  text: '#F7F3FA',
  muted: '#B7A9C4',
  faint: '#8A7A99',

  primary: '#00FF85', // electric green
  primaryPressed: '#00D96F',
  primarySoft: 'rgba(0,255,133,0.13)',
  onPrimary: '#14031C',

  push: '#FF2882', // hot pink: an exact score, the big moments
  pushSoft: 'rgba(255,40,130,0.15)',
  onPush: '#FFFFFF',

  gold: '#F5C451', // trophies, champions
  goldSoft: 'rgba(245,196,81,0.14)',
  onGold: '#1A1208',

  good: '#00FF85',
  goodSoft: 'rgba(0,255,133,0.13)',
  bad: '#FF6B6B',
  badSoft: 'rgba(255,107,107,0.12)',
  caution: '#FFD43B',

  silver: '#C9D3E6',
  bronze: '#D2925A',

  cyan: '#04F5FF',
};

/** Each competition's look: its background, its glow and its accent. */
export const COMP_THEME = {
  PL: {
    name: 'Premier League',
    short: 'PREMIER LEAGUE',
    bg: ['#3D0A4F', '#1A0424'] as [string, string],
    accent: '#00FF85',
    glow: '#FF2882',
    onAccent: '#14031C',
    ink: '#FFFFFF',
  },
  CL: {
    name: 'Champions League',
    short: 'CHAMPIONS LEAGUE',
    bg: ['#0B2463', '#030A24'] as [string, string],
    accent: '#C9D3E6',
    glow: '#3D8BFF',
    onAccent: '#030A24',
    ink: '#FFFFFF',
  },
} as const;
export type CompId = keyof typeof COMP_THEME;

export const font = {
  display: 'TitilliumWeb_700Bold_Italic',
  displayHeavy: 'TitilliumWeb_900Black',
  body: 'TitilliumWeb_400Regular',
  bodyMedium: 'TitilliumWeb_600SemiBold',
  bodySemi: 'TitilliumWeb_700Bold',
  mono: 'JetBrainsMono_700Bold',
  monoRegular: 'JetBrainsMono_500Medium',
};

export const space = (n: number) => n * 4;
export const radius = { sm: 4, md: 8, lg: 12, xl: 16, pill: 999 };
