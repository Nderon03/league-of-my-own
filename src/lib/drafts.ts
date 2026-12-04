/**
 * Scores you've typed but not sent yet. Type a score, tick Confirm on that card, then Submit sends
 * every confirmed score in one go. Nothing reaches the server until Submit.
 */
import { useCallback, useMemo, useState } from 'react';
import type { Prediction } from '@/lib/types';

/** `ok`: you've ticked Confirm on it */
export interface Draft { h: number | null; a: number | null; ok?: boolean }
export type Side = 'h' | 'a';
/** side null: the card is open with no box picked (the Confirm button is showing) */
export interface Editing { id: number; side: Side | null }

export const complete = (d: Draft | undefined): d is { h: number; a: number; ok?: boolean } => !!d && d.h !== null && d.a !== null;

/** Pure: the drafts after typing `n` into one box, and which box to jump to next. */
export function typeGoal(
  drafts: Record<number, Draft>, saved: Map<number, Pick<Prediction, 'home' | 'away'>> | undefined, id: number, side: Side, n: number,
): { drafts: Record<number, Draft>; next: Editing | null } {
  const s = saved?.get(id);
  const cur = drafts[id] ?? (s ? { h: s.home, a: s.away } : { h: null, a: null });
  const d: Draft = { h: cur.h, a: cur.a, [side]: n };
  const out = { ...drafts };
  // back to what's saved: nothing to send
  if (s && d.h === s.home && d.a === s.away) delete out[id];
  else out[id] = d;
  // home then away; then the Confirm button (or back to home if it's still empty)
  const next: Editing = side === 'h' && d.a === null ? { id, side: 'a' } : d.h === null ? { id, side: 'h' } : side === 'h' ? { id, side: 'a' } : { id, side: null };
  return { drafts: out, next };
}

/** Pure: tick Confirm on a finished score. */
export function confirmDraft(drafts: Record<number, Draft>, id: number): Record<number, Draft> {
  const d = drafts[id];
  if (!complete(d)) return drafts;
  return { ...drafts, [id]: { ...d, ok: true } };
}

export function useScoreDrafts(saved: Map<number, Prediction> | undefined) {
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [editing, setEditing] = useState<Editing | null>(null);

  const type = useCallback((id: number, side: Side, n: number) => {
    setDrafts((ds) => {
      const r = typeGoal(ds, saved, id, side, n);
      setEditing(r.next);
      return r.drafts;
    });
  }, [saved]);
  const confirm = useCallback((id: number) => { setDrafts((ds) => confirmDraft(ds, id)); setEditing(null); }, []);

  /** confirmed, ready to submit */
  const ready = useMemo(() => Object.entries(drafts).filter(([, d]) => complete(d) && d.ok).map(([id, d]) => ({ match: Number(id), home: d.h!, away: d.a! })), [drafts]);
  /** typed but not ticked yet */
  const unconfirmed = Object.values(drafts).filter((d) => !d.ok).length;
  const drop = useCallback((ids: number[]) => setDrafts((ds) => { const o = { ...ds }; ids.forEach((i) => delete o[i]); return o; }), []);
  const discard = useCallback(() => { setDrafts({}); setEditing(null); }, []);

  return { drafts, editing, setEditing, type, confirm, ready, unconfirmed, pending: Object.keys(drafts).length, drop, discard };
}
