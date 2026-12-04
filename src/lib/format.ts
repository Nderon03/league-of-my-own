import { useEffect, useState } from 'react';

/** Dates are stored in UTC and shown in the viewer's local time. */
export function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** "2d 4h" until a time, or "Locked" once it's passed. */
export function countdown(iso: string, now = Date.now()): string {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return 'Locked';
  const m = Math.floor(ms / 60_000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}

/** Days, hours, minutes left — for big countdowns. */
export function countdownParts(iso: string, now = Date.now()): [string, number][] {
  const ms = Math.max(0, Date.parse(iso) - now);
  return [['Days', Math.floor(ms / 86_400_000)], ['Hrs', Math.floor((ms % 86_400_000) / 3_600_000)], ['Mins', Math.floor((ms % 3_600_000) / 60_000)]];
}

/** The time now, ticking every `every` ms (so countdowns and locks update on their own). */
export function useNow(every = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

/** 1st, 2nd, 3rd, 4th… */
export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
