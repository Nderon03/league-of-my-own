/**
 * LEAGUE OF MY OWN design tokens. Matchday under the floodlights: a deep royal purple, electric
 * green for everything good (a right result, saved, live), hot pink for the big moments (an exact
 * score), gold for trophies. The Champions League screens swap to midnight navy and silver stars
 * (see COMP_THEME). Contrast checked for body text ≥ 4.5:1.
 */
const DARK = {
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
  /** hot pink behind white text (4.6:1) */
  pushFill: '#E0156E',
  onPush: '#FFFFFF',

  gold: '#F5C451', // trophies, champions
  goldSoft: 'rgba(245,196,81,0.14)',
  onGold: '#1A1208',

  good: '#00FF85',
  goodSoft: 'rgba(0,255,133,0.13)',
  bad: '#FF6B6B',
  badSoft: 'rgba(255,107,107,0.12)',
  caution: '#FFD43B',
  /** right result, wrong score (the reveal's orange outline) */
  orange: '#FF9F43',

  silver: '#C9D3E6',
  bronze: '#D2925A',

  cyan: '#04F5FF',
  tabBar: '#0B0310',
};

/** Daylight: the same colours, deep enough to read on white. Contrast checked for body text ≥ 4.5:1. */
const LIGHT: typeof DARK = {
  bg: '#F6F2FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EFE8F5',
  raised: '#E7DDF0',
  border: 'rgba(26,6,36,0.10)',
  borderStrong: 'rgba(26,6,36,0.20)',

  text: '#1A0624',
  muted: '#5B4A6B',
  faint: '#6E5E7E',

  primary: '#006E3C',
  primaryPressed: '#005A31',
  primarySoft: 'rgba(0,110,60,0.12)',
  onPrimary: '#FFFFFF',

  push: '#C20C5B',
  pushSoft: 'rgba(194,12,91,0.11)',
  pushFill: '#C20C5B',
  onPush: '#FFFFFF',

  gold: '#8A6200',
  goldSoft: 'rgba(138,98,0,0.12)',
  onGold: '#FFFFFF',

  good: '#006E3C',
  goodSoft: 'rgba(0,110,60,0.12)',
  bad: '#C62828',
  badSoft: 'rgba(198,40,40,0.10)',
  caution: '#8A6200',
  orange: '#B54708',

  silver: '#5E6B80',
  bronze: '#9A5B26',

  cyan: '#007A80',
  tabBar: '#FFFFFF',
};

/** The live palette. Swapped in place by applyScheme, so `c.text` is always the current one. */
export const c = { ...DARK };

/** Each competition's look: its background, its glow and its accent. */
const COMP_DARK = {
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
};
type CompLook = { name: string; short: string; bg: [string, string]; accent: string; glow: string; onAccent: string; ink: string };
const COMP_LIGHT: Record<keyof typeof COMP_DARK, CompLook> = {
  PL: { ...COMP_DARK.PL, bg: ['#EBDDF3', '#F6F2FA'], accent: '#006E3C', glow: '#C20C5B', onAccent: '#FFFFFF', ink: '#1A0624' },
  CL: { ...COMP_DARK.CL, bg: ['#DCE5F7', '#F2F5FB'], accent: '#2B4C9B', glow: '#2F6FE0', onAccent: '#FFFFFF', ink: '#030A24' },
};
/** Each competition's look, for the current scheme. The share-out recap always uses the dark one. */
export const COMP_THEME: Record<keyof typeof COMP_DARK, CompLook> = { PL: { ...COMP_DARK.PL }, CL: { ...COMP_DARK.CL } };
export const COMP_THEME_DARK: Record<keyof typeof COMP_DARK, CompLook> = COMP_DARK;
export type CompId = keyof typeof COMP_DARK;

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

// ── light and dark ────────────────────────────────────────────────────────────────────────
export type Scheme = 'dark' | 'light';
export type AppearancePref = 'system' | Scheme;
export const APPEARANCE_KEY = 'appearance';
export let scheme: Scheme = 'dark';
let version = 0;
export const schemeVersion = () => version;

/** Switch every colour to `s`. Screens re-read them when the app remounts (see ThemeRoot). */
export function applyScheme(s: Scheme): boolean {
  if (s === scheme) return false;
  scheme = s;
  Object.assign(c, s === 'light' ? LIGHT : DARK);
  for (const k of Object.keys(COMP_DARK) as CompId[]) Object.assign(COMP_THEME[k], s === 'light' ? COMP_LIGHT[k] : COMP_DARK[k]);
  version++;
  return true;
}

/** A stylesheet that is rebuilt when the scheme changes: `const st = themed(() => StyleSheet.create({...}))`. */
export function themed<T extends object>(make: () => T): T {
  let cache: T | null = null;
  let at = -1;
  return new Proxy({} as T, {
    get: (_t, k) => {
      if (at !== version || !cache) { cache = make(); at = version; }
      return (cache as Record<string | symbol, unknown>)[k];
    },
  });
}

/** What to use for a preference ('system' follows the phone). */
export const resolveScheme = (pref: AppearancePref | null | undefined, system: string | null | undefined): Scheme =>
  pref === 'light' || pref === 'dark' ? pref : pref === 'system' && system === 'light' ? 'light' : 'dark';

// on the web the choice is in localStorage, so the very first paint is already in the right colours
try {
  const g = globalThis as { localStorage?: Storage; matchMedia?: (q: string) => { matches: boolean } };
  const pref = g.localStorage?.getItem(APPEARANCE_KEY) as AppearancePref | null | undefined;
  applyScheme(resolveScheme(pref, g.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
} catch { /* dark it is */ }

// Screens drawn straight onto the stadium backdrop use see-through whites and blacks. In daylight
// they turn into see-through ink and frosted white panels. Call them while rendering.
/** text on the backdrop: white in the dark, ink in daylight (a touch stronger, to stay readable) */
export const fg = (a = 1) => (scheme === 'light' ? `rgba(26,6,36,${Math.min(1, +(a + 0.2).toFixed(2))})` : a >= 1 ? '#FFFFFF' : `rgba(255,255,255,${a})`);
/** a faint fill or border on the backdrop */
export const wash = (a: number) => (scheme === 'light' ? `rgba(26,6,36,${+(a * 0.7).toFixed(3)})` : `rgba(255,255,255,${a})`);
/** a dark glass panel on the backdrop; frosted white in daylight */
export const shade = (a: number) => (scheme === 'light' ? `rgba(255,255,255,${Math.min(0.92, +(a * 2.6).toFixed(2))})` : `rgba(0,0,0,${a})`);
