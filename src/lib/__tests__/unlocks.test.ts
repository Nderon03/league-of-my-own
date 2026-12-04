import { showcaseChoice, unlockNews } from '../unlocks';

describe('unlocks', () => {
  it('reports nothing when nothing changed', () => {
    expect(unlockNews({ level: 3, titles: [] }, { level: 3, titles: [] })).toBeNull();
  });
  it('lists what a level-up opens', () => {
    const news = unlockNews({ level: 4, titles: [] }, { level: 5, titles: [] })!;
    expect(news.levelUp).toBe(true);
    expect(news.items.map((i) => i.name)).toEqual(expect.arrayContaining(['Forest kit', 'Chevron design', 'Scarf bars background', 'Flares effect', 'The number 10 shirt']));
  });
  it('lists new titles and shows off the best thing', () => {
    const news = unlockNews({ level: 2, titles: [] }, { level: 2, titles: ['top_bins'] })!;
    expect(news.items).toEqual([{ kind: 'title', key: 'top_bins', name: '“Top Bins” title' }]);
    const big = unlockNews({ level: 4, titles: [] }, { level: 5, titles: [] })!;
    expect(showcaseChoice(big.items)).toMatchObject({ card_effect: 'flares', card_pattern: 'scarf', kit: 'forest', crest: 'chevron', shirt_number: 10 });
  });
});
