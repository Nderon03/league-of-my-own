/** "Your season": opens the shareable recap for the competition you're looking at. */
import React, { useMemo, useState } from 'react';
import { useComp } from '@/lib/compStore';
import { useCareer, useCompetition, useLeaderboard, useMyGroups } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { ordinal } from '@/lib/format';
import { recapNumbers } from '@/lib/recap';
import { useAuth } from '@/providers/AuthProvider';
import { Trophy } from './Art';
import { SeasonRecap, type Recap } from './SeasonRecap';
import { Button } from './ui';
import { COMP_THEME, COMP_THEME_DARK } from '@/theme/tokens';

export function RecapButton() {
  const { profile, userId } = useAuth();
  const [comp] = useComp();
  const [open, setOpen] = useState(false);
  const competition = useCompetition(comp);
  const career = useCareer(userId ?? undefined);
  const board = useLeaderboard(comp, null, null, open);
  const groups = useMyGroups();
  const group = [...(groups.data ?? [])].sort((a, b) => b.members - a.members)[0];
  const gboard = useLeaderboard(comp, group?.id ?? null, null, open && !!group);
  const season = competition.data?.season;

  const recap = useMemo((): Recap | null => {
    if (!profile || !userId || !season) return null;
    const theme = COMP_THEME_DARK[comp]; // the shared card is always the night look
    const rows = career.rows.filter((r) => r.competition_id === comp && r.season === season);
    const n = recapNumbers(rows);
    const rankIn = (t: { user_id: string; points: number }[] | undefined) => {
      const me = t?.find((r) => r.user_id === userId);
      return me && t ? t.filter((r) => r.points > me.points).length + 1 : null;
    };
    const rank = rankIn(board.data);
    // the table's points include season picks, so the card agrees with the table
    const total = board.data?.find((r) => r.user_id === userId)?.points ?? n.points;
    const grank = rankIn(gboard.data);
    const moments: Recap['moments'] = [];
    if (n.bestMatchday) moments.push({ icon: 'flame', title: `Matchday ${n.bestMatchday.matchday}: ${n.bestMatchday.points} pts`, detail: 'Your best matchday' });
    if (n.wildestExact) moments.push({ icon: 'locate', title: `Called ${n.wildestExact.h}-${n.wildestExact.a} on the nose`, detail: n.wildestExact.matchday ? `Exact score, matchday ${n.wildestExact.matchday}` : 'Exact score' });
    if (n.bestRun >= 2) moments.push({ icon: 'trending-up', title: `${n.bestRun} in a row`, detail: 'Your longest run of results with points' });
    const ongoing = !competition.data?.season_settled_at;
    return {
      brand: 'LEAGUE OF MY OWN',
      season: `${season}/${String((season + 1) % 100).padStart(2, '0')} ${theme.short}`,
      ongoing,
      name: profile.display_name,
      position: rank ? { big: ordinal(rank), line: `of ${board.data!.length.toLocaleString()} in the ${theme.name}` } : null,
      also: grank && group ? `${ordinal(grank)} of ${gboard.data!.length} in ${group.name}` : null,
      stats: [
        { label: 'Points', value: String(total) },
        { label: 'Exact scores', value: String(n.exact) },
        { label: 'Hit rate', value: `${Math.round(n.hitRate * 100)}%` },
        { label: career.info.title, value: `Level ${career.info.level}` },
      ],
      moments,
      footer: 'Predict every match. Free to play.',
      colors: [theme.glow, theme.bg[1], theme.accent],
    };
  }, [profile, userId, season, comp, career.rows, career.info, board.data, gboard.data, group, competition.data]);

  if (!profile) return null;
  return (
    <>
      <Button variant="secondary" icon="images-outline" title={`Your ${COMP_THEME[comp].name} season, as a story`} onPress={() => setOpen(true)} />
      {open && recap ? (
        <SeasonRecap r={recap} hero={<Trophy name={profile.display_name} look={lookFor(profile, career.info.level)} size={132} />} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
