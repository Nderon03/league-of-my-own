/**
 * Bonus points, as the database works them out (lomo.pick_bonuses): shown on the match cards.
 * Kept pure so they can be tested; the server's numbers are always the ones that count.
 */

/** The winner sat 4+ places below the loser: +1; 8+: +2; 12+: +3. A draw between sides 8+ apart: +1. */
export function upsetPoints(h: number | null, a: number | null, hr: number | null | undefined, ar: number | null | undefined): number {
  if (h == null || a == null || hr == null || ar == null) return 0;
  if (h === a) return Math.abs(hr - ar) >= 8 ? 1 : 0;
  const gap = h > a ? hr - ar : ar - hr;
  return gap >= 12 ? 3 : gap >= 8 ? 2 : gap >= 4 ? 1 : 0;
}

/** Before kick-off: what the underdog winning would be worth (null if it isn't an upset on paper). */
export function upsetPreview(hr: number | null | undefined, ar: number | null | undefined): { side: 'home' | 'away'; points: number; draw: number } | null {
  if (hr == null || ar == null || hr === ar) return null;
  const side = hr > ar ? 'home' : 'away';
  const points = side === 'home' ? upsetPoints(1, 0, hr, ar) : upsetPoints(0, 1, hr, ar);
  if (!points) return null;
  return { side, points, draw: upsetPoints(1, 1, hr, ar) };
}

/** Upset meter, 0 to 3 bars. */
export const upsetLevel = (hr: number | null | undefined, ar: number | null | undefined) => upsetPreview(hr, ar)?.points ?? 0;

export const derbyKey = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null ? '' : `${Math.min(a, b)}-${Math.max(a, b)}`);

export interface Bonus { match_id: number; base: number; rarity: number; derby: number; club: number; upset: number; half_time: number }

export const bonusTotal = (b: Bonus | undefined) => (b ? b.rarity + b.derby + b.club + b.upset + b.half_time : 0);

/** "+3 rarity", "+5 derby"…, only the ones that scored. */
export function bonusLines(b: Bonus | undefined): string[] {
  if (!b) return [];
  const out: string[] = [];
  if (b.rarity) out.push(`+${b.rarity} rarity`);
  if (b.derby) out.push(`+${b.derby} derby`);
  if (b.club) out.push(`+${b.club} your club`);
  if (b.upset) out.push(`+${b.upset} upset`);
  if (b.half_time) out.push(`+${b.half_time} half-time call`);
  return out;
}

/** Who won the second half, from the half-time and full-time scores. */
export function secondHalf(h: number | null, a: number | null, hh: number | null | undefined, ha: number | null | undefined): 'home' | 'away' | 'level' | null {
  if (h == null || a == null || hh == null || ha == null) return null;
  const x = h - hh;
  const y = a - ha;
  return x > y ? 'home' : x < y ? 'away' : 'level';
}

/** Half-time calls are open during the break, and never past kick-off + 60 minutes. */
export function liveCallOpen(m: { status: string; kickoff: string }, now: number): boolean {
  const k = Date.parse(m.kickoff);
  return m.status === 'PAUSED' && now >= k + 40 * 60_000 && now < k + 60 * 60_000;
}
