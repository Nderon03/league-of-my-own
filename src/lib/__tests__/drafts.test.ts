import { complete, confirmDraft, typeGoal } from '../drafts';

const saved = new Map([[1, { home: 2, away: 1 }]]);

test('typing home then away on an empty match: hops to away, then to Confirm', () => {
  const a = typeGoal({}, saved, 7, 'h', 3);
  expect(a.drafts[7]).toEqual({ h: 3, a: null });
  expect(a.next).toEqual({ id: 7, side: 'a' });
  expect(complete(a.drafts[7])).toBe(false);
  const b = typeGoal(a.drafts, saved, 7, 'a', 0);
  expect(b.drafts[7]).toEqual({ h: 3, a: 0 });
  expect(b.next).toEqual({ id: 7, side: null });
  expect(complete(b.drafts[7])).toBe(true);
});

test('typing away first goes back to home', () => {
  expect(typeGoal({}, saved, 7, 'a', 1).next).toEqual({ id: 7, side: 'h' });
});

test('editing a saved score starts from it, and going back to it leaves nothing to send', () => {
  const a = typeGoal({}, saved, 1, 'h', 0);
  expect(a.drafts[1]).toEqual({ h: 0, a: 1 });
  const b = typeGoal(a.drafts, saved, 1, 'h', 2);
  expect(b.drafts[1]).toBeUndefined();
});

test('confirm only ticks a finished score, and changing it un-ticks it', () => {
  expect(confirmDraft({ 7: { h: 1, a: null } }, 7)[7].ok).toBeUndefined();
  const ok = confirmDraft({ 7: { h: 1, a: 0 } }, 7);
  expect(ok[7]).toEqual({ h: 1, a: 0, ok: true });
  expect(typeGoal(ok, saved, 7, 'a', 2).drafts[7].ok).toBeUndefined();
});
