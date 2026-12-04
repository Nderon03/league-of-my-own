/** The weekly battle on the Matchday tab: data for BattleCard. */
import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { q, rpc } from '@/lib/api';
import { useFriendships, useNames } from '@/lib/data';
import { battleBoard, opponentIn, weekEnds, weekOf, type Battle } from '@/lib/battles';
import { countdown } from '@/lib/matchday';
import { matchPoints } from '@/lib/progress';
import { useAuth } from '@/providers/AuthProvider';
import { BattleCard } from './BattleCard';
import { peek } from './CardPeek';

export function Battles() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const friends = useFriendships();
  const battles = useQuery({
    queryKey: ['battles', userId],
    enabled: !!userId,
    queryFn: () => q<Battle[]>(supabase.from('battles').select('week, user_a, user_b, started_by').order('week')),
  });
  const thisWeek = weekOf(new Date().toISOString());
  const people = useMemo(() => [...new Set([userId!, ...(battles.data ?? []).map((b) => opponentIn(b, userId!))])].filter(Boolean), [battles.data, userId]);
  // everyone's settled predictions (shared cache with profiles)
  const scored = useQueries({
    queries: people.map((id) => ({
      queryKey: ['scored-lite', id],
      staleTime: 60_000,
      queryFn: async () => (await q<{ home: number; away: number; matches: { kickoff: string; status: string; home_goals: number | null; away_goals: number | null } }[]>(
        supabase.from('predictions').select('home, away, matches!inner(kickoff, status, home_goals, away_goals)').eq('user_id', id).eq('matches.status', 'FINISHED'),
      )).filter((r) => r.matches.home_goals !== null && r.matches.away_goals !== null)
        .map((r) => ({ week: weekOf(r.matches.kickoff), pts: matchPoints(r.home, r.away, r.matches.home_goals!, r.matches.away_goals!) })),
    })),
  });
  const names = useNames([...people, ...(friends.data?.friends ?? [])]);
  const nameOf = (id: string) => names.data?.find((n) => n.id === id)?.display_name ?? '…';
  const board = useMemo(() => {
    const byUser = new Map(people.map((id, i) => [id, scored[i]?.data ?? []]));
    const points = (u: string, w: string) => (byUser.get(u) ?? []).filter((r) => r.week === w).reduce((n, r) => n + r.pts, 0);
    return battleBoard(battles.data ?? [], userId ?? '', points, thisWeek);
  }, [battles.data, people, scored, userId, thisWeek]);
  const [error, setError] = useState<string | null>(null);
  const start = useMutation({
    mutationFn: (friend: string) => rpc('start_battle', { p_friend: friend }),
    onMutate: () => setError(null),
    onError: (e) => setError((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['battles'] }),
  });

  if (!userId || battles.isLoading || battles.isError) return null;
  const cur = board.current;
  return (
    <BattleCard
      scope="this week's matches"
      current={cur ? { opponent: nameOf(cur.opponent), me: cur.me, them: cur.them, endsIn: countdown(weekEnds(cur.week).getTime() - Date.now()), record: board.records.get(cur.opponent) } : null}
      opponentId={cur?.opponent}
      onOpen={(id) => peek(id)}
      last={board.last && board.last.week === weekOf(new Date(Date.now() - 7 * 86_400_000).toISOString()) ? { ...board.last, opponent: nameOf(board.last.opponent) } : null}
      friends={(friends.data?.friends ?? []).map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name))}
      onStart={(id) => start.mutate(id)}
      starting={start.isPending ? start.variables ?? null : null}
      error={error}
      onAddFriends={() => router.push('/friends')}
    />
  );
}
