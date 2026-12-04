/**
 * Which competition you're looking at (Premier League or Champions League), shared by every
 * screen and remembered on this device.
 */
import { useSyncExternalStore } from 'react';
import type { CompId } from './types';

const KEY = 'lomo.comp';
let current: CompId = (() => {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return v === 'CL' ? 'CL' : 'PL';
  } catch { return 'PL'; }
})();
const listeners = new Set<() => void>();

export function setComp(v: CompId) {
  if (v === current) return;
  current = v;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, v); } catch { /* private mode */ }
  listeners.forEach((l) => l());
}

export function useComp(): [CompId, (v: CompId) => void] {
  const v = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current, () => current);
  return [v, setComp];
}
