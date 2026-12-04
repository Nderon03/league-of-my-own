/**
 * Player card customisation: kit colours, a shirt design, a squad number, a terrace chant and the
 * club you support. The best ones unlock with your career level — that's the flex.
 *
 * Unlocks are checked when a card is SHOWN, from the owner's level (worked out from settled
 * predictions, like badges): pick something you haven't unlocked and everyone simply sees the
 * default. So it can't be faked through the API. Pure; see __tests__/cosmetics.test.ts.
 */
import { OCCASIONS, occasion } from './occasions';

export interface Kit {
  key: string; name: string; colors: [string, string]; accent: string; unlock: number;
  /** an animated kit: the colourways it slowly shifts through on your art and your card */
  cycle?: [string, string][];
  /** limited: only for those who played on this occasion (lib/occasions) */
  occasion?: string;
}
export interface Design { key: string; name: string; unlock: number }

/** unlock = the career level (1–10) that opens it. Colours only: no club's actual kit. */
export const KITS: Kit[] = [
  { key: 'royal', name: 'Royal Purple', colors: ['#5B1F7A', '#1A0424'], accent: '#00FF85', unlock: 1 },
  { key: 'blood', name: 'Blood Red', colors: ['#D7263D', '#4A0610'], accent: '#FFFFFF', unlock: 1 },
  { key: 'sky', name: 'Sky', colors: ['#6CB4EE', '#123A63'], accent: '#FFFFFF', unlock: 2 },
  { key: 'heatwave', name: 'Heatwave', colors: ['#FF5A1F', '#4A0A06'], accent: '#FFFFFF', unlock: 3, cycle: [['#FF5A1F', '#4A0A06'], ['#FF2882', '#3A0626'], ['#FFB020', '#5A2A00']] },
  { key: 'claret', name: 'Claret & Blue', colors: ['#7A1E3A', '#2A0612'], accent: '#8FCBF0', unlock: 3 },
  { key: 'tangerine', name: 'Tangerine', colors: ['#FF8A1F', '#5A2600'], accent: '#14031C', unlock: 4 },
  { key: 'forest', name: 'Forest', colors: ['#1E7A46', '#06210F'], accent: '#F5C451', unlock: 5 },
  { key: 'monochrome', name: 'Monochrome', colors: ['#F4F4F6', '#14141A'], accent: '#14141A', unlock: 6 },
  { key: 'midnight', name: 'Midnight Navy', colors: ['#16307A', '#030A24'], accent: '#C9D3E6', unlock: 7 },
  { key: 'aurora', name: 'Aurora', colors: ['#14B8A6', '#0B1E3F'], accent: '#FFFFFF', unlock: 7, cycle: [['#14B8A6', '#0B1E3F'], ['#9333EA', '#1E0B3F'], ['#16A34A', '#062A1A'], ['#2563EB', '#0A1240']] },
  { key: 'gold', name: 'Golden Boot', colors: ['#F5C451', '#5C410A'], accent: '#14031C', unlock: 8 },
  { key: 'neon', name: 'Neon Nights', colors: ['#FF2882', '#2A0640'], accent: '#00FF85', unlock: 9 },
  { key: 'diamond', name: 'Diamond', colors: ['#DCF4FF', '#3A5A9A'], accent: '#FF2882', unlock: 10 },
  { key: 'final_day', name: 'Final Day', colors: ['#00C46A', '#062A1A'], accent: '#FFFFFF', unlock: 1, occasion: 'occ_final_day', cycle: [['#00C46A', '#062A1A'], ['#F5C451', '#3A2606'], ['#E0234E', '#3A0612'], ['#6CB4EE', '#0A1E3A']] },
  { key: 'holo', name: 'Holo', colors: ['#7C3AED', '#1E1B4B'], accent: '#FFFFFF', unlock: 10, cycle: [['#7C3AED', '#1E1B4B'], ['#DB2777', '#3B0764'], ['#0891B2', '#172554'], ['#059669', '#2E1065'], ['#D97706', '#4C0519']] },
];

/** The DESIGN on whichever art you show (shirt, crest or trophy). Stored as `crest`. */
export const DESIGNS: Design[] = [
  { key: 'plain', name: 'Plain', unlock: 1 },
  { key: 'stripes', name: 'Stripes', unlock: 1 },
  { key: 'hoops', name: 'Hoops', unlock: 2 },
  { key: 'halves', name: 'Halves', unlock: 3 },
  { key: 'sash', name: 'Sash', unlock: 4 },
  { key: 'chevron', name: 'Chevron', unlock: 5 },
  { key: 'quarters', name: 'Quarters', unlock: 6 },
  { key: 'bolt', name: 'Lightning', unlock: 7 },
  { key: 'stars', name: 'Starry Night', unlock: 8 },
  { key: 'crown', name: 'Crown', unlock: 9 },
  { key: 'galaxy', name: 'Galaxy', unlock: 10 },
];

/** What sits in the middle of the card. */
export interface CardArt { key: 'crest' | 'shirt' | 'trophy'; name: string; unlock: number }
export const ARTS: CardArt[] = [
  { key: 'crest', name: 'Crest', unlock: 1 },
  { key: 'shirt', name: 'Shirt', unlock: 2 },
  { key: 'trophy', name: 'Trophy', unlock: 3 },
];

/** Your crest grows with your level: a new badge shape every couple of levels, and a star for every level. */
export const CRESTS: { from: number; name: string }[] = [
  { from: 1, name: 'Heater' },
  { from: 3, name: 'Iberian' },
  { from: 5, name: 'Roundel' },
  { from: 7, name: 'Crowned' },
  { from: 9, name: 'Royal' },
  { from: 10, name: 'Starburst' },
];
export const crestFor = (level: number) => [...CRESTS].reverse().find((t) => level >= t.from)!;

/** The trophy you lift changes with your level: a new piece of silverware every couple of levels. */
export const TROPHIES: { from: number; name: string }[] = [
  { from: 1, name: 'The Sunday Cup' },
  { from: 3, name: 'The County Shield' },
  { from: 5, name: 'Big Ears' },
  { from: 7, name: 'The Jug' },
  { from: 9, name: 'The Crown Cup' },
  { from: 10, name: 'The Star' },
];
export const trophyFor = (level: number) => [...TROPHIES].reverse().find((t) => level >= t.from)!;

/** The card's background. */
export interface Pattern { key: string; name: string; unlock: number; occasion?: string }
export const PATTERNS: Pattern[] = [
  { key: 'pitch', name: 'Mown pitch', unlock: 1 },
  { key: 'net', name: 'Goal net', unlock: 1 },
  { key: 'chalk', name: 'Tactics board', unlock: 2 },
  { key: 'halftone', name: 'Comic dots', unlock: 2 },
  { key: 'terrace', name: 'Terraces', unlock: 3 },
  { key: 'centre', name: 'Centre circle', unlock: 4 },
  { key: 'scarf', name: 'Scarf bars', unlock: 5 },
  { key: 'sunburst', name: 'Sunburst', unlock: 6 },
  { key: 'lights', name: 'Floodlights', unlock: 7 },
  { key: 'starball', name: 'Starball', unlock: 8 },
  { key: 'stadium', name: 'Stadium at night', unlock: 9 },
  { key: 'boxing_day', name: 'Boxing Day', unlock: 1, occasion: 'occ_boxing_day' },
  { key: 'final_night', name: 'Final Night', unlock: 1, occasion: 'occ_cl_final' },
];

/** Something moving on the card. */
export interface Effect { key: string; name: string; unlock: number; occasion?: string }
export const EFFECTS: Effect[] = [
  { key: 'none', name: 'None', unlock: 1 },
  { key: 'shimmer', name: 'Shine', unlock: 2 },
  { key: 'rain', name: 'Rainy night', unlock: 3 },
  { key: 'snow', name: 'Snow game', unlock: 4 },
  { key: 'flares', name: 'Flares', unlock: 5 },
  { key: 'sweep', name: 'Floodlight sweep', unlock: 6 },
  { key: 'confetti', name: 'Ticker tape', unlock: 8 },
  { key: 'fireworks', name: 'Fireworks', unlock: 9 },
  { key: 'holo', name: 'Holographic', unlock: 10 },
  { key: 'new_year', name: 'Midnight', unlock: 1, occasion: 'occ_new_year' },
];

/** A title under your name: earned with a badge tier (or a level), checked whenever the card is shown. */
export type TierName = 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';
export interface Title { key: string; name: string; badge?: string; tier?: TierName; level?: number; occasion?: string }
export const TITLES: Title[] = [
  { key: 'top_bins', name: 'Top Bins', badge: 'sniper', tier: 'Bronze' },
  { key: 'on_fire', name: 'On Fire', badge: 'streak', tier: 'Bronze' },
  { key: 'giant_killer', name: 'Giant Killer', badge: 'upset', tier: 'Silver' },
  { key: 'bore_draw', name: 'Bore Draw Merchant', badge: 'draws', tier: 'Silver' },
  { key: 'ever_present', name: 'Ever-Present', badge: 'regular', tier: 'Gold' },
  { key: 'european_royalty', name: 'European Royalty', badge: 'europe', tier: 'Gold' },
  { key: 'the_oracle', name: 'The Oracle', badge: 'sniper', tier: 'Gold' },
  { key: 'unstoppable', name: 'Unstoppable', badge: 'streak', tier: 'Hall of Fame' },
  { key: 'legend', name: 'Club Legend', level: 10 },
  { key: 'day_one', name: 'Day One', occasion: 'occ_opening_day' },
];
const TIER_RANK: Record<TierName, number> = { Bronze: 1, Silver: 2, Gold: 3, 'Hall of Fame': 4 };

export function titleEarned(t: Title, level: number, badges: { key: string; tier: string | null }[]): boolean {
  if (t.occasion) return badges.some((b) => b.key === t.occasion);
  if (t.level !== undefined) return level >= t.level;
  const b = badges.find((x) => x.key === t.badge);
  return !!b?.tier && TIER_RANK[b.tier as TierName] >= TIER_RANK[t.tier!];
}

/** The number 10 shirt is for level 5+, the number 7 for 8+; everyone else picks 1–99. */
export const NUMBER_LEVEL: Record<number, number> = { 10: 5, 7: 8 };
export const TAGLINE_MAX = 40;

export interface CardChoices {
  kit?: string | null; crest?: string | null; shirt_number?: number | null; tagline?: string | null; fav_team?: number | null;
  card_art?: string | null; card_pattern?: string | null; card_effect?: string | null; card_title?: string | null;
}
export interface Look {
  kit: Kit; design: Design; number: number | null; tagline: string | null; favTeam: number | null;
  art: CardArt; pattern: Pattern; effect: Effect; title: Title | null;
  /** the owner's level (1–10): the metal on the card gets better with it */
  level: number;
}

/** The finish your art gets from your level: trims, the trophy and the crest's edge. Earned, never picked. */
export interface Material { key: string; name: string; metal: [string, string, string]; gems: number; sparkle: boolean }
export const MATERIALS: { from: number; m: Material }[] = [
  { from: 1, m: { key: 'tin', name: 'Tin', metal: ['#E6E2EC', '#9A92A8', '#4A4458'], gems: 0, sparkle: false } },
  { from: 3, m: { key: 'bronze', name: 'Bronze', metal: ['#F6C9A0', '#D2925A', '#6E3F17'], gems: 0, sparkle: false } },
  { from: 5, m: { key: 'silver', name: 'Silver', metal: ['#FFFFFF', '#C9D3E6', '#5F6470'], gems: 0, sparkle: false } },
  { from: 7, m: { key: 'gold', name: 'Gold', metal: ['#FFF1B8', '#F2C14E', '#7A5208'], gems: 2, sparkle: false } },
  { from: 9, m: { key: 'jewelled', name: 'Jewelled gold', metal: ['#FFF6D8', '#F5C451', '#8A5E0C'], gems: 4, sparkle: true } },
  { from: 10, m: { key: 'diamond', name: 'Diamond', metal: ['#FFFFFF', '#DCE9F7', '#7F95B5'], gems: 6, sparkle: true } },
];
export function materialFor(level: number): Material {
  let m = MATERIALS[0].m;
  for (const x of MATERIALS) if (level >= x.from) m = x.m;
  return m;
}

export const numberOk = (n: number | null | undefined, level: number) =>
  n != null && Number.isInteger(n) && n >= 1 && n <= 99 && level >= (NUMBER_LEVEL[n] ?? 1);

type Earned = { key: string; tier: string | null }[];
/** unlocked: reached its level, and (if it's limited) played on its occasion */
export const has = (x: { unlock: number; occasion?: string }, level: number, earned: Earned) =>
  x.unlock <= level && (!x.occasion || earned.some((b) => b.key === x.occasion));
/** what opens it, for the lock label */
export const opensWith = (x: { unlock: number; occasion?: string }) => (x.occasion ? occasion(x.occasion)?.how ?? 'a special occasion' : `level ${x.unlock}`);

/** What everyone actually sees: the owner's choices, with anything not unlocked swapped for the default. */
export function lookFor(choices: CardChoices | null | undefined, level: number, badges: { key: string; tier: string | null }[] = []): Look {
  const ch = choices ?? {};
  return {
    kit: KITS.find((l) => l.key === ch.kit && has(l, level, badges)) ?? KITS[0],
    design: DESIGNS.find((h) => h.key === ch.crest && h.unlock <= level) ?? DESIGNS[0],
    number: numberOk(ch.shirt_number, level) ? ch.shirt_number! : null,
    tagline: ch.tagline?.trim().slice(0, TAGLINE_MAX) || null,
    favTeam: ch.fav_team ?? null,
    art: ARTS.find((x) => x.key === ch.card_art && x.unlock <= level) ?? ARTS[0],
    pattern: PATTERNS.find((x) => x.key === ch.card_pattern && has(x, level, badges)) ?? PATTERNS[0],
    effect: EFFECTS.find((x) => x.key === ch.card_effect && has(x, level, badges)) ?? EFFECTS[0],
    title: TITLES.find((x) => x.key === ch.card_title && titleEarned(x, level, badges)) ?? null,
    level: Math.min(10, Math.max(1, level)),
  };
}

/** What's next to unlock, so there's always something to chase. */
export function nextUnlock(level: number): { level: number; items: string[] } | null {
  const items = [
    ...KITS.filter((l) => l.unlock > level).map((l) => ({ at: l.unlock, name: `${l.name} kit` })),
    ...DESIGNS.filter((h) => h.unlock > level).map((h) => ({ at: h.unlock, name: `${h.name} design` })),
    ...ARTS.filter((x) => x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} art` })),
    ...PATTERNS.filter((x) => x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} background` })),
    ...EFFECTS.filter((x) => x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} effect` })),
    ...Object.entries(NUMBER_LEVEL).filter(([, at]) => at > level).map(([n, at]) => ({ at, name: `the number ${n} shirt` })),
    ...([[3, 'Bronze'], [5, 'Silver'], [7, 'Gold'], [9, 'Platinum'], [10, 'Diamond']] as const).filter(([at]) => at > level).map(([at, n]) => ({ at, name: `the ${n} frame` })),
    ...TROPHIES.filter((t) => t.from > level).map((t) => ({ at: t.from, name: `${t.name} trophy` })),
    ...CRESTS.filter((t) => t.from > level).map((t) => ({ at: t.from, name: `the ${t.name} crest` })),
  ];
  if (!items.length) return null;
  const at = Math.min(...items.map((i) => i.at));
  return { level: at, items: items.filter((i) => i.at === at).map((i) => i.name) };
}

// ── Try it on: preview anything, save only what you've unlocked ────────────────────────────
const EVERY_BADGE = [...new Set([...TITLES.map((t) => t.badge), ...OCCASIONS.map((o) => o.key)].filter(Boolean))].map((key) => ({ key: key!, tier: 'Hall of Fame' }));
export const tryOnLook = (choices: CardChoices): Look => lookFor(choices, 99, EVERY_BADGE);

export function lockedChoices(choices: CardChoices, level: number, badges: { key: string; tier: string | null }[]): { field: keyof CardChoices; name: string; why: string }[] {
  const out: { field: keyof CardChoices; name: string; why: string }[] = [];
  const lvl = <T extends { key: string; name: string; unlock: number; occasion?: string }>(field: keyof CardChoices, list: T[], kind: string) => {
    const x = list.find((i) => i.key === choices[field]);
    if (x && !has(x, level, badges)) out.push({ field, name: `${x.name} ${kind}`, why: opensWith(x) });
  };
  lvl('kit', KITS, 'kit');
  lvl('crest', DESIGNS, 'design');
  lvl('card_art', ARTS, 'art');
  lvl('card_pattern', PATTERNS, 'background');
  lvl('card_effect', EFFECTS, 'effect');
  const n = choices.shirt_number;
  if (n != null && NUMBER_LEVEL[n] && level < NUMBER_LEVEL[n]) out.push({ field: 'shirt_number', name: `The number ${n} shirt`, why: `level ${NUMBER_LEVEL[n]}` });
  const t = TITLES.find((x) => x.key === choices.card_title);
  if (t && !titleEarned(t, level, badges)) out.push({ field: 'card_title', name: `“${t.name}” title`, why: t.occasion ? occasion(t.occasion)?.how ?? '' : t.level ? `level ${t.level}` : `${t.tier} ${t.badge?.replace(/_/g, ' ')} badge` });
  return out;
}

export function keepUnlocked(choices: CardChoices, saved: CardChoices, level: number, badges: { key: string; tier: string | null }[]): CardChoices {
  const out = { ...choices };
  for (const l of lockedChoices(choices, level, badges)) (out as Record<string, unknown>)[l.field] = saved[l.field] ?? null;
  return out;
}
