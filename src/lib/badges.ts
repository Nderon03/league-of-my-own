/**
 * Badges, tiered Bronze / Silver / Gold / Hall of Fame, worked out from settled predictions (so they
 * can never disagree with the points). Pure and unit-tested.
 */
import { matchPoints, matchdayKey, type Scored } from './progress';

export type Tier = 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';
export interface Badge { key: string; name: string; icon: string; color: string; tier: Tier | null; progress: string; value: number }

const TIERS: Tier[] = ['Bronze', 'Silver', 'Gold', 'Hall of Fame'];
export const TIER_COLOR: Record<Tier, string> = { Bronze: '#D2925A', Silver: '#C9D3E6', Gold: '#F5C451', 'Hall of Fame': '#C77DFF' };

function tiered(key: string, name: string, icon: string, value: number, steps: [number, number, number, number], unit: string): Badge {
  const reached = steps.filter((s) => value >= s).length;
  const tier = reached ? TIERS[reached - 1] : null;
  const next = steps[reached];
  return { key, name, icon, tier, value, color: tier ? TIER_COLOR[tier] : '#7A6A8A', progress: next === undefined ? `${value} ${unit}` : `${value}/${next} ${unit}` };
}

/** The longest run of results in a row (by kick-off). */
export function bestRun(rows: Scored[]): number {
  let best = 0;
  let run = 0;
  for (const r of [...rows].sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))) {
    run = matchPoints(r.ph, r.pa, r.h, r.a) > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function badgesFor(rows: Scored[]): Badge[] {
  const exact = rows.filter((r) => r.ph === r.h && r.pa === r.a).length;
  const draws = rows.filter((r) => r.h === r.a && r.ph === r.pa).length;
  // an away win you called, by two goals or more: the upset nobody saw coming
  const upsets = rows.filter((r) => r.a - r.h >= 2 && r.pa > r.ph).length;
  // a goal-fest: 5+ goals, and you called the exact score
  const goalfest = rows.filter((r) => r.h + r.a >= 5 && r.ph === r.h && r.pa === r.a).length;
  const ucl = rows.filter((r) => r.competition_id === 'CL' && matchPoints(r.ph, r.pa, r.h, r.a) > 0).length;
  const days = new Set(rows.filter((r) => r.matchday !== null).map(matchdayKey)).size;
  return [
    tiered('sniper', 'Top Bins', 'locate', exact, [1, 10, 30, 75], 'exact scores'),
    tiered('streak', 'On a Run', 'flame', bestRun(rows), [3, 6, 10, 15], 'results in a row'),
    tiered('draws', 'Bore Draw Oracle', 'remove-circle', draws, [1, 5, 12, 25], 'draws called'),
    tiered('upset', 'Giant Killer', 'flash', upsets, [1, 4, 10, 20], 'away upsets called'),
    tiered('goalfest', 'Goal Fest', 'football', goalfest, [1, 3, 6, 10], '5-goal games nailed'),
    tiered('europe', 'European Nights', 'star', ucl, [5, 20, 50, 100], 'Champions League results'),
    tiered('regular', 'Ever-Present', 'calendar', days, [5, 15, 30, 50], 'matchdays'),
  ];
}
