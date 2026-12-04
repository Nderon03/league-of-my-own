/**
 * Topped a matchday? The next time you open the app, you lift your trophy. Checks the last
 * finished matchday against everyone and against each of your groups; shown once per win, on
 * this device.
 */
import React, { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueries } from '@tanstack/react-query';
import { rpc } from '@/lib/api';
import { useCareer, useFinishedMatchdays, useMyGroups } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { toppedBy } from '@/lib/weekwin';
import type { TableRow } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { Trophy } from './Art';
import { TrophyLift } from './TrophyLift';
import { c } from '@/theme/tokens';

const SEEN = (uid: string) => `trophy-lift:${uid}`;

export function WeekWin() {
  const { profile, userId } = useAuth();
  const career = useCareer(userId ?? undefined);
  const days = useFinishedMatchdays();
  const groups = useMyGroups();
  const last = days.data?.[days.data.length - 1];
  const [comp, , md] = (last ?? '').split('-');
  const tables = useMemo(() => [{ id: null as string | null, name: 'everyone' }, ...(groups.data ?? []).slice(0, 6).map((g) => ({ id: g.id as string | null, name: g.name }))], [groups.data]);
  const boards = useQueries({
    queries: tables.map((t) => ({
      queryKey: ['leaderboard', comp, t.id, Number(md)],
      enabled: !!last && !!groups.data,
      staleTime: 5 * 60_000,
      queryFn: async () => (await rpc<TableRow[]>('leaderboard', { p_competition: comp, p_group: t.id, p_matchday: Number(md) })).map((r) => ({ ...r, points: Number(r.points) })),
    })),
  });
  const ready = !!userId && !!last && boards.length > 0 && boards.every((b) => b.isSuccess);
  // groups first (that's where the bragging is), then everyone; a group of one doesn't count
  const win = useMemo(() => {
    if (!ready) return null;
    const order = [...tables.keys()].sort((a, b) => (tables[a].id === null ? 1 : 0) - (tables[b].id === null ? 1 : 0));
    for (const i of order) {
      const rows = boards[i].data ?? [];
      if (rows.length < 2 || !toppedBy(rows, userId!)) continue;
      const mine = rows.find((r) => r.user_id === userId)!;
      return { key: `${last}:${tables[i].id ?? 'all'}`, table: tables[i].name, points: mine.points, shared: rows.filter((r) => r.points === mine.points).length > 1 };
    }
    return null;
  }, [ready, tables, boards, userId, last]);

  const [show, setShow] = useState<typeof win>(null);
  useEffect(() => {
    if (!win || !userId) return;
    AsyncStorage.getItem(SEEN(userId)).then((seen) => { if (seen !== win.key) setShow(win); }).catch(() => {});
  }, [win, userId]);

  if (!show || !profile) return null;
  const close = () => { AsyncStorage.setItem(SEEN(userId!), show.key).catch(() => {}); setShow(null); };
  const look = lookFor(profile, career.info.level);
  return (
    <TrophyLift
      kicker={comp === 'CL' ? 'MATCHDAY WINNER · EUROPE' : 'MATCHDAY WINNER'}
      title={`Matchday ${md} is yours`}
      sub={`${show.shared ? 'Joint top' : 'Top'} of ${show.table === 'everyone' ? 'the whole league' : show.table} with ${show.points} pts`}
      trophy={<Trophy name={profile.display_name} look={look} size={210} />}
      colors={[c.gold, c.primary, '#FFFFFF', '#7B2CFF', '#FF2D87']}
      onClose={close}
    />
  );
}
