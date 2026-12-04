import { ARTS, DESIGNS, EFFECTS, KITS, PATTERNS, TITLES, keepUnlocked, lockedChoices, lookFor, materialFor, nextUnlock, numberOk, tryOnLook } from '../cosmetics';

describe('cosmetics', () => {
  it('shows only what the owner has unlocked', () => {
    const look = lookFor({ kit: 'diamond', crest: 'galaxy', card_art: 'trophy', card_pattern: 'starball', card_effect: 'fireworks', shirt_number: 7 }, 1);
    expect(look.kit.key).toBe(KITS[0].key);
    expect(look.design.key).toBe('plain');
    expect(look.art.key).toBe('crest');
    expect(look.pattern.key).toBe(PATTERNS[0].key);
    expect(look.effect.key).toBe('none');
    expect(look.number).toBeNull();
    const top = lookFor({ kit: 'diamond', crest: 'galaxy', card_art: 'trophy', shirt_number: 7 }, 10);
    expect([top.kit.key, top.design.key, top.art.key, top.number]).toEqual(['diamond', 'galaxy', 'trophy', 7]);
  });
  it('guards the special numbers', () => {
    expect(numberOk(10, 4)).toBe(false);
    expect(numberOk(10, 5)).toBe(true);
    expect(numberOk(23, 1)).toBe(true);
    expect(numberOk(0, 10)).toBe(false);
    expect(numberOk(100, 10)).toBe(false);
  });
  it('earns titles from badges', () => {
    expect(lookFor({ card_title: 'top_bins' }, 1).title).toBeNull();
    expect(lookFor({ card_title: 'top_bins' }, 1, [{ key: 'sniper', tier: 'Bronze' }]).title?.name).toBe('Top Bins');
    expect(lookFor({ card_title: 'legend' }, 10).title?.name).toBe('Club Legend');
  });
  it('lets you try anything on but saves only what is unlocked', () => {
    expect(tryOnLook({ kit: 'diamond' }).kit.key).toBe('diamond');
    const locked = lockedChoices({ kit: 'diamond', shirt_number: 10 }, 2, []);
    expect(locked.map((l) => l.field)).toEqual(['kit', 'shirt_number']);
    expect(keepUnlocked({ kit: 'diamond', crest: 'stripes' }, { kit: 'sky' }, 2, [])).toEqual({ kit: 'sky', crest: 'stripes' });
  });
  it('always has something next, until the top', () => {
    expect(nextUnlock(1)?.level).toBe(2);
    expect(nextUnlock(10)).toBeNull();
    expect(materialFor(1).key).toBe('tin');
    expect(materialFor(10).key).toBe('diamond');
  });
  it('has unique keys everywhere', () => {
    for (const list of [KITS, DESIGNS, ARTS, PATTERNS, EFFECTS, TITLES]) expect(new Set(list.map((x) => x.key)).size).toBe(list.length);
  });
});

describe('card art', () => {
  it('opens crest, then shirt, then trophy, and old ball/boot picks fall back to the crest', () => {
    expect(ARTS.map((a) => [a.key, a.unlock])).toEqual([['crest', 1], ['shirt', 2], ['trophy', 3]]);
    expect(lookFor({ card_art: 'ball' }, 10).art.key).toBe('crest');
    expect(lookFor({ card_art: 'boot' }, 10).art.key).toBe('crest');
    expect(lookFor({ card_art: 'shirt' }, 1).art.key).toBe('crest');
    expect(lookFor({ card_art: 'trophy' }, 3).art.key).toBe('trophy');
  });
});
