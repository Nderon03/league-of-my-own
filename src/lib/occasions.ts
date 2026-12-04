/**
 * Limited cosmetics: earned only by predicting on a real occasion (Boxing Day, New Year's Day,
 * opening day, the final day, the Champions League final). Miss it and you wait a year. Worked
 * out from your settled predictions like badges, so they can't be faked.
 * Pure; see __tests__/occasions.test.ts.
 */
import type { Scored } from './progress';

export interface Occasion { key: string; name: string; how: string }
export const OCCASIONS: Occasion[] = [
  { key: 'occ_opening_day', name: 'Opening Day', how: 'predicting on the Premier League’s opening day' },
  { key: 'occ_boxing_day', name: 'Boxing Day', how: 'predicting a match on Boxing Day' },
  { key: 'occ_new_year', name: 'New Year’s Day', how: 'predicting a match on New Year’s Day' },
  { key: 'occ_final_day', name: 'Final Day', how: 'predicting on the Premier League’s final day' },
  { key: 'occ_cl_final', name: 'Final Night', how: 'predicting the Champions League final' },
];
export const occasion = (key: string | undefined) => OCCASIONS.find((o) => o.key === key);

/** which occasions a settled prediction counts for (dates in UK time, which is UTC in winter) */
function onesFor(r: Scored): string[] {
  const d = new Date(r.kickoff);
  const out: string[] = [];
  if (d.getUTCMonth() === 11 && d.getUTCDate() === 26) out.push('occ_boxing_day');
  if (d.getUTCMonth() === 0 && d.getUTCDate() === 1) out.push('occ_new_year');
  if (r.competition_id === 'PL' && r.matchday === 1) out.push('occ_opening_day');
  if (r.competition_id === 'PL' && r.matchday === 38) out.push('occ_final_day');
  if (r.competition_id === 'CL' && r.stage === 'FINAL') out.push('occ_cl_final');
  return out;
}

/** the occasions you've played, shaped like badges so cosmetics can check them the same way */
export function occasionsFor(rows: Scored[]): { key: string; tier: string }[] {
  const got = new Set(rows.flatMap(onesFor));
  return OCCASIONS.filter((o) => got.has(o.key)).map((o) => ({ key: o.key, tier: 'Gold' }));
}
