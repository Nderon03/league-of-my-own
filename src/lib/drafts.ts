/**
 * Scores you've typed but not saved yet. Nothing goes to the server until you press Save, so you
 * can fill in a whole matchday and send it in one go (or bin it).
 */
import { useCallback, useMemo, useState } from 'react';
import type { Prediction } from '@/lib/types';

export interface Draft { h: number | null; a: number | null }
export type Side = 'h' | 'a';
export interface Editing { id: number; side: Side }

export const complete = (d: Draft | undefined): d is { h: number; a: number } => !!d && d.h !== null && d.a !== null;

/** Pure: the drafts after typing `n` into one box, and which box to jump to next. */
export function typeGoal(
  drafts: Record<number, Draft>, saved: Map<number, Pick<Prediction, 'home' | 'away'>> | undefined, id: number, side: Side, n: number,
): { drafts: Record<number, Draft>; next: Editing | null } {
  const s = saved?.get(id);
  const cur = drafts[id] ?? (s ? { h: s.home, a: s.away } : { h: null, a: null });
  const d = { ...cur, [side]: n };
  const out = { ...drafts };
  // back to what's saved: nothing to save
  if (s && d.h === s.home && d.a === s.away) delete out[id];
  else out[id] = d;
  // home then away; then done (or back to home if it's still empty)
  const next: Editing | null = side === 'h' ? { id, side: 'a' } : d.h === null ? { id, side: 'h' } : null;
  return { drafts: out, next };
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

  const ready = useMemo(() => Object.entries(drafts).filter(([, d]) => complete(d)).map(([id, d]) => ({ match: Number(id), home: d.h!, away: d.a! })), [drafts]);
  const drop = useCallback((ids: number[]) => setDrafts((ds) => { const o = { ...ds }; ids.forEach((i) => delete o[i]); return o; }), []);
  const discard = useCallback(() => { setDrafts({}); setEditing(null); }, []);

  return { drafts, editing, setEditing, type, ready, pending: Object.keys(drafts).length, drop, discard };
}
