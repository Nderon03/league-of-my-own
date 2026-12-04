/** One-off tips ("tap a score to start"): shown until you've done the thing once, on this device. */
import { useCallback, useState } from 'react';

const read = (key: string) => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(`lomo.hint.${key}`) === 'done'; } catch { return false; }
};

export function useHint(key: string): [boolean, () => void] {
  const [done, setDone] = useState(() => read(key));
  const finish = useCallback(() => {
    setDone(true);
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(`lomo.hint.${key}`, 'done'); } catch { /* private mode */ }
  }, [key]);
  return [!done, finish];
}
