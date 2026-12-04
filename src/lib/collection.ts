/**
 * Your collection: every set of things you can unlock, and which you have. Pure, so the same list
 * drives the collection screen and its tests.
 */
import { ARTS, CRESTS, DESIGNS, EFFECTS, KITS, NUMBER_LEVEL, PATTERNS, TITLES, TROPHIES, has, titleEarned } from './cosmetics';
import type { Badge } from './badges';

export interface CollectionItem { key: string; name: string; got: boolean; why: string; swatch?: string[]; icon?: string; color?: string }
export interface CollectionGroup { title: string; icon: string; items: CollectionItem[] }

const lvl = (n: number) => `lvl ${n}`;
const opens = (x: { unlock: number; occasion?: string }) => (x.occasion ? 'limited' : lvl(x.unlock));

export function collectionFor(level: number, badges: Badge[], occasions: { key: string; tier: string }[] = []): CollectionGroup[] {
  const earned = [...badges, ...occasions];
  return [
    { title: 'Kits', icon: 'color-palette-outline', items: KITS.map((k) => ({ key: k.key, name: k.name, got: has(k, level, earned), why: opens(k), swatch: [k.colors[0], k.colors[1], k.accent] })) },
    { title: 'Designs', icon: 'shirt-outline', items: DESIGNS.map((d) => ({ key: d.key, name: d.name, got: d.unlock <= level, why: lvl(d.unlock), icon: 'shirt-outline' })) },
    { title: 'Card art', icon: 'brush-outline', items: ARTS.map((a) => ({ key: a.key, name: a.name, got: a.unlock <= level, why: lvl(a.unlock), icon: 'brush-outline' })) },
    { title: 'Crests', icon: 'shield-outline', items: CRESTS.map((x) => ({ key: String(x.from), name: x.name, got: x.from <= level, why: lvl(x.from), icon: 'shield-outline' })) },
    { title: 'Trophies', icon: 'trophy-outline', items: TROPHIES.map((x) => ({ key: String(x.from), name: x.name.replace(/^The /, ''), got: x.from <= level, why: lvl(x.from), icon: 'trophy-outline' })) },
    { title: 'Backgrounds', icon: 'image-outline', items: PATTERNS.map((x) => ({ key: x.key, name: x.name, got: has(x, level, earned), why: opens(x), icon: 'image-outline' })) },
    { title: 'Effects', icon: 'sparkles-outline', items: EFFECTS.map((x) => ({ key: x.key, name: x.name, got: has(x, level, earned), why: opens(x), icon: 'sparkles-outline' })) },
    { title: 'Shirt numbers', icon: 'medal-outline', items: Object.entries(NUMBER_LEVEL).map(([n, at]) => ({ key: n, name: `Number ${n}`, got: at <= level, why: lvl(at), icon: 'medal-outline' })) },
    { title: 'Titles', icon: 'ribbon-outline', items: TITLES.map((t) => ({ key: t.key, name: t.name, got: titleEarned(t, level, earned), why: t.occasion ? 'limited' : t.level ? lvl(t.level) : `${t.tier ?? ''} badge`.trim(), icon: 'ribbon-outline' })) },
    { title: 'Badges', icon: 'ribbon-outline', items: badges.map((b) => ({ key: b.key, name: b.tier ? `${b.name} · ${b.tier}` : b.name, got: !!b.tier, why: 'not yet', icon: b.icon, color: b.color })) },
  ];
}
