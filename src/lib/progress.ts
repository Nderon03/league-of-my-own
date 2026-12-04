/**
 * XP and the career ladder, worked out only from settled predictions (a match that's finished), so
 * they can never show anything that didn't happen, and anyone's can be worked out the same way.
 * From Sunday League to Legend: every level after that is another Legend season (★).
 * Pure functions; see __tests__/progress.test.ts.
 */

/** One settled prediction: what you said (ph–pa) and what happened (h–a) after 90 minutes. */
export interface Scored {
  match_id: number; competition_id: string; season: number; matchday: number | null; kickoff: string;
  /** e.g. 'FINAL' (for limited cosmetics) */
  stage?: string;
  ph: number; pa: number; h: number; a: number;
}

/** 5 for the exact score, 3 for the right result (home win, draw, away win), otherwise 0. */
export function matchPoints(ph: number, pa: number, h: number, a: number): number {
  if (ph === h && pa === a) return 5;
  return Math.sign(ph - pa) === Math.sign(h - a) ? 3 : 0;
}
export const outcome = (h: number, a: number) => (h > a ? 'H' : h < a ? 'A' : 'D');

// ── XP ──────────────────────────────────────────────────────────────────────────────────────
export const XP_PER_MATCH = 4; // turning up: a settled match you predicted
export const XP_PER_POINT = 2; // every point you scored
export const XP_PER_EXACT = 6; // on top, for an exact score

export const matchXp = (s: Scored) => {
  const p = matchPoints(s.ph, s.pa, s.h, s.a);
  return XP_PER_MATCH + XP_PER_POINT * p + (p === 5 ? XP_PER_EXACT : 0);
};
export const totalXp = (rows: Scored[]) => rows.reduce((n, r) => n + matchXp(r), 0);

// ── The career ──────────────────────────────────────────────────────────────────────────────
export const LEVELS = [
  { title: 'Sunday League', xp: 0 },
  { title: 'Non-League', xp: 120 },
  { title: 'Academy', xp: 300 },
  { title: 'League Two', xp: 550 },
  { title: 'Championship', xp: 900 },
  { title: 'Top Flight', xp: 1350 },
  { title: 'European Nights', xp: 1900 },
  { title: 'Title Winner', xp: 2600 },
  { title: 'Ballon d’Or', xp: 3500 },
  { title: 'Legend', xp: 4600 },
] as const;
/** After Legend, every this much XP is another Legend season. */
export const LEGEND_SEASON = 1200;
/** The bar is split into thirds: kick-off, half-time, full-time. */
export const SECTORS = 3;

/** The frame round your card: it gets better every two levels. */
export type Border = 'none' | 'bronze' | 'silver' | 'gold' | 'purple' | 'diamond';
export const BORDER_COLOR: Record<Border, string> = {
  none: '#4A3A5A', bronze: '#D2925A', silver: '#C9D3E6', gold: '#F5C451', purple: '#C77DFF', diamond: '#9FF0FF',
};
const BORDERS: Border[] = ['none', 'none', 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold', 'purple', 'diamond'];

export interface LevelInfo {
  level: number; title: string; xp: number; floor: number; next: number; nextTitle: string;
  /** 0–1 through this level */
  progress: number;
  sectors: number;
  toNext: number;
  /** Legend seasons completed after reaching Legend */
  legendLaps: number;
  border: Border;
}

export function levelFor(xp: number): LevelInfo {
  const x = Math.max(0, Math.floor(xp));
  let i = 0;
  while (i + 1 < LEVELS.length && x >= LEVELS[i + 1].xp) i++;
  const top = i === LEVELS.length - 1;
  const legendLaps = top ? Math.floor((x - LEVELS[i].xp) / LEGEND_SEASON) : 0;
  const floor = top ? LEVELS[i].xp + legendLaps * LEGEND_SEASON : LEVELS[i].xp;
  const next = top ? floor + LEGEND_SEASON : LEVELS[i + 1].xp;
  const progress = (x - floor) / (next - floor);
  return {
    level: i + 1, title: LEVELS[i].title, xp: x, floor, next,
    nextTitle: top ? `Legend season ${legendLaps + 2}` : LEVELS[i + 1].title,
    progress, sectors: Math.min(SECTORS, Math.floor(progress * SECTORS)), toNext: next - x, legendLaps, border: BORDERS[i],
  };
}

// ── Head to head: the matchdays you both played ─────────────────────────────────────────────
export interface HeadToHead { matchdays: number; mine: number; theirs: number; tied: number }

export const matchdayKey = (s: Pick<Scored, 'competition_id' | 'season' | 'matchday'>) => `${s.competition_id}-${s.season}-${s.matchday}`;

export function headToHead(me: Scored[], them: Scored[]): HeadToHead {
  const byDay = (rows: Scored[]) => {
    const m = new Map<string, number>();
    for (const r of rows) if (r.matchday !== null) m.set(matchdayKey(r), (m.get(matchdayKey(r)) ?? 0) + matchPoints(r.ph, r.pa, r.h, r.a));
    return m;
  };
  const a = byDay(me);
  const b = byDay(them);
  const out: HeadToHead = { matchdays: 0, mine: 0, theirs: 0, tied: 0 };
  for (const [d, pa] of a) {
    const pb = b.get(d);
    if (pb === undefined) continue;
    out.matchdays++;
    if (pa > pb) out.mine++;
    else if (pb > pa) out.theirs++;
    else out.tied++;
  }
  return out;
}

/** The numbers on the back of a card. */
export function backStats(rows: Scored[]): { label: string; value: string }[] {
  const pts = rows.map((r) => matchPoints(r.ph, r.pa, r.h, r.a));
  const byDay = new Map<string, number>();
  rows.forEach((r, i) => byDay.set(matchdayKey(r), (byDay.get(matchdayKey(r)) ?? 0) + pts[i]));
  const wins = rows.filter((r, i) => pts[i] > 0 && r.ph !== r.pa).length;
  return [
    { label: 'Points', value: String(pts.reduce((n, p) => n + p, 0)) },
    { label: 'Exact scores', value: String(pts.filter((p) => p === 5).length) },
    { label: 'Hit rate', value: pts.length ? `${Math.round((pts.filter((p) => p > 0).length / pts.length) * 100)}%` : '–' },
    { label: 'Best matchday', value: byDay.size ? `${Math.max(...byDay.values())} pts` : '–' },
    { label: 'Matchdays', value: String(byDay.size) },
    { label: 'Called winners', value: String(wins) },
  ];
}
