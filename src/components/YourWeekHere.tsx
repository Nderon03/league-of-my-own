/** League of My Own's "Your week": last week's matches, your best and worst call (see YourWeek.tsx). */
import React, { useMemo } from 'react';
import { isFinished, pointsFor } from '@/lib/matchday';
import { lastWeek, useShowYourWeek, YourWeek } from './YourWeek';
import type { Match, Prediction, Team } from '@/lib/types';

export function YourWeekHere({ matches, preds, teams }: { matches: Match[] | undefined; preds: Map<number, Prediction> | undefined; teams: Map<number, Team> | undefined }) {
  const [show, close] = useShowYourWeek();
  const week = useMemo(() => {
    if (!show || !matches || !preds) return null;
    const { from, to } = lastWeek();
    const calls = matches
      .filter((m) => isFinished(m) && preds.has(m.id) && Date.parse(m.kickoff) >= from && Date.parse(m.kickoff) < to)
      .map((m) => ({ m, p: preds.get(m.id)!, pts: pointsFor(m, preds.get(m.id)) ?? 0 }));
    if (!calls.length) return null;
    const miss = (x: (typeof calls)[number]) => Math.abs(x.p.home - x.m.home_goals!) + Math.abs(x.p.away - x.m.away_goals!);
    return {
      points: calls.reduce((n, x) => n + x.pts, 0),
      calls: calls.length,
      best: calls.filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts || miss(a) - miss(b))[0],
      worst: calls.filter((x) => x.pts === 0).sort((a, b) => miss(b) - miss(a))[0],
    };
  }, [show, matches, preds]);
  if (!week) return null;
  const name = (id: number | null) => (id != null ? teams?.get(id)?.short_name : null) ?? '?';
  const call = (x: NonNullable<typeof week.best>) => `${name(x.m.home_team_id)} ${x.p.home}–${x.p.away} ${name(x.m.away_team_id)}`;
  return (
    <YourWeek
      onClose={close}
      summary={{
        points: week.points,
        calls: week.calls,
        best: week.best ? { title: call(week.best), detail: week.best.pts === 5 ? 'Spot on: the exact score.' : `Right result (it finished ${week.best.m.home_goals}–${week.best.m.away_goals}).` } : null,
        worst: week.worst ? { title: call(week.worst), detail: `It finished ${week.worst.m.home_goals}–${week.worst.m.away_goals}.` } : null,
      }}
    />
  );
}
