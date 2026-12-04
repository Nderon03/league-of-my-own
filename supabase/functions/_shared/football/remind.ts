/**
 * "Kick-off in 1 hour": who to nudge. Matches are grouped by kick-off time (a slot); for each slot
 * starting within the hour, anyone who has played this season (predicted at least once in that
 * competition) but hasn't scored every match in the slot gets one nudge. Pure; see __tests__/remind.test.ts.
 */
export interface UpcomingMatch { id: number; competition_id: string; kickoff: string }
export interface Nudge { user: string; slot: string; left: number; competition: string }

const HOUR = 3_600_000;

export function reminderTargets(
  matches: UpcomingMatch[],
  /** every prediction for these matches: who has already scored them */
  predicted: { user_id: string; match_id: number }[],
  /** who has played each competition this season, with a push token */
  players: { user_id: string; competition_id: string }[],
  now: number,
): Nudge[] {
  const soon = matches.filter((m) => { const t = Date.parse(m.kickoff); return t > now && t <= now + HOUR; });
  const slots = new Map<string, UpcomingMatch[]>();
  for (const m of soon) {
    const k = `${m.competition_id}@${new Date(m.kickoff).toISOString()}`;
    slots.set(k, [...(slots.get(k) ?? []), m]);
  }
  const done = new Set(predicted.map((p) => `${p.user_id}:${p.match_id}`));
  const out: Nudge[] = [];
  for (const [slot, ms] of slots) {
    const comp = ms[0].competition_id;
    for (const p of players) {
      if (p.competition_id !== comp) continue;
      const left = ms.filter((m) => !done.has(`${p.user_id}:${m.id}`)).length;
      if (left) out.push({ user: p.user_id, slot, left, competition: comp });
    }
  }
  return out;
}

export const reminderMessage = (left: number, competition: string) => ({
  title: 'Kick-off in 1 hour',
  body: `${left} ${competition === 'CL' ? 'Champions League' : 'Premier League'} match${left === 1 ? '' : 'es'} still need${left === 1 ? 's' : ''} your score.`,
});
