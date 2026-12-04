/**
 * "You unlocked…": what's new on your card since you last looked. Compares a snapshot (level,
 * titles earned) with now. Pure; see __tests__/unlocks.test.ts.
 */
import { occasion } from './occasions';
import { ARTS, CRESTS, DESIGNS, EFFECTS, KITS, NUMBER_LEVEL, PATTERNS, TITLES, TROPHIES } from './cosmetics';

/** the frame round your card: [level it arrives, name] (drawn by components/TierFrame) */
export const FRAMES: [number, string][] = [[3, 'Bronze'], [5, 'Silver'], [7, 'Gold'], [9, 'Platinum'], [10, 'Diamond']];

export interface Snapshot {
  level: number; titles: string[];
  /** limited occasions played (lib/occasions); missing on older snapshots */
  occasions?: string[];
}
export interface Unlock { kind: 'kit' | 'design' | 'art' | 'pattern' | 'effect' | 'title' | 'number' | 'frame' | 'trophy' | 'crest'; key: string; name: string }
export interface UnlockNews {
  /** your level when you last looked */
  from: number;
  levelUp: boolean;
  /** a real occasion you just played, with its limited items */
  occasion?: string;
  items: Unlock[];
}

const between = (x: { unlock: number }, a: Snapshot, b: Snapshot) => x.unlock > a.level && x.unlock <= b.level;

export function unlockNews(before: Snapshot, now: Snapshot): UnlockNews | null {
  const items: Unlock[] = [
    ...KITS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'kit' as const, key: x.key, name: `${x.name} kit` })),
    ...DESIGNS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'design' as const, key: x.key, name: `${x.name} design` })),
    ...ARTS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'art' as const, key: x.key, name: `${x.name} art` })),
    ...PATTERNS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'pattern' as const, key: x.key, name: `${x.name} background` })),
    ...EFFECTS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'effect' as const, key: x.key, name: `${x.name} effect` })),
    ...Object.entries(NUMBER_LEVEL).filter(([, at]) => at > before.level && at <= now.level).map(([n]) => ({ kind: 'number' as const, key: n, name: `The number ${n} shirt` })),
    ...FRAMES.filter(([at]) => at > before.level && at <= now.level).map(([at, name]) => ({ kind: 'frame' as const, key: String(at), name: `${name} frame` })),
    ...TROPHIES.filter((t) => t.from > 1 && t.from > before.level && t.from <= now.level).map((t) => ({ kind: 'trophy' as const, key: String(t.from), name: `${t.name} trophy` })),
    ...CRESTS.filter((t) => t.from > 1 && t.from > before.level && t.from <= now.level).map((t) => ({ kind: 'crest' as const, key: String(t.from), name: `${t.name} crest` })),
    ...TITLES.filter((t) => now.titles.includes(t.key) && !before.titles.includes(t.key)).map((t) => ({ kind: 'title' as const, key: t.key, name: `“${t.name}” title` })),
  ];
  // limited items: from occasions you've just played (an old snapshot without any takes note first)
  const fresh = before.occasions ? (now.occasions ?? []).filter((o) => !before.occasions!.includes(o)) : [];
  const ltd = (list: { key: string; name: string; occasion?: string }[], kind: 'kit' | 'pattern' | 'effect', what: string) =>
    list.filter((x) => x.occasion && fresh.includes(x.occasion)).map((x) => ({ kind, key: x.key, name: `${x.name} ${what} (limited)` }));
  items.unshift(...ltd(KITS, 'kit', 'kit'), ...ltd(PATTERNS, 'pattern', 'background'), ...ltd(EFFECTS, 'effect', 'effect'));
  const levelUp = now.level > before.level;
  if (!levelUp && !items.length) return null;
  return { from: before.level, levelUp, occasion: occasion(fresh[fresh.length - 1])?.name, items };
}

/** The most eye-catching new thing, to show on your card in the reveal. */
export function showcaseChoice(items: Unlock[]): Record<string, string | number> {
  const order = ['effect', 'pattern', 'art', 'kit', 'design', 'title', 'number'] as const;
  const field = { effect: 'card_effect', pattern: 'card_pattern', art: 'card_art', kit: 'kit', design: 'crest', title: 'card_title', number: 'shirt_number' } as const;
  const out: Record<string, string | number> = {};
  for (const k of order) {
    const it = items.find((i) => i.kind === k);
    if (it) out[field[k]] = k === 'number' ? Number(it.key) : it.key;
  }
  return out;
}
