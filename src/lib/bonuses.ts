/** Bonus points, derbies, your club, half-time calls and bold calls: reading and saving. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { q, rpc } from './api';
import { supabase } from './supabase';
import { useAuth } from '@/providers/AuthProvider';
import { derbyKey, type Bonus } from './bonusRules';
import type { CompId, Prediction } from './types';

/** Derby pairs: "57-73" → "North London derby". */
export function useDerbies() {
  return useQuery({
    queryKey: ['derbies'],
    staleTime: 6 * 3600_000,
    queryFn: async () => {
      const rows = await q<{ team_a: number; team_b: number; name: string }[]>(supabase.from('derbies').select('team_a, team_b, name')).catch(() => []);
      return new Map(rows.map((r) => [derbyKey(r.team_a, r.team_b), r.name]));
    },
  });
}

/** The club that gets you double points right now, and when you can next change it. */
export function useMyClub() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-club', userId],
    enabled: !!userId,
    queryFn: async () => {
      const rows = await rpc<{ team_id: number | null; since: string; next_change: string }[]>('my_club').catch(() => []);
      return rows[0] ?? null;
    },
  });
}

/** Your bonuses on finished matches (rarity counted against everyone). */
export function useMyBonuses(comp: CompId, matchday: number | null) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['bonuses', comp, matchday, userId],
    enabled: !!userId,
    queryFn: async () => {
      const rows = await rpc<(Bonus & { user_id: string })[]>('pick_bonuses', { p_competition: comp, p_group: null, p_matchday: matchday }).catch(() => []);
      return new Map(rows.filter((r) => r.user_id === userId).map((r) => [r.match_id, r]));
    },
  });
}

export type SecondHalfCall = 'home' | 'away' | 'level';

/** Your half-time calls on these matches. */
export function useMyLiveCalls(matchIds: number[]) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['live-calls', userId, matchIds.join(',')],
    enabled: !!userId && matchIds.length > 0,
    queryFn: async () => {
      const rows = await q<{ match_id: number; call: SecondHalfCall }[]>(supabase.from('live_calls').select('match_id, call').eq('user_id', userId!).in('match_id', matchIds)).catch(() => []);
      return new Map(rows.map((r) => [r.match_id, r.call]));
    },
  });
}

export function useMakeLiveCall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ match, call }: { match: number; call: SecondHalfCall }) => rpc('make_live_call', { p_match: match, p_call: call }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['live-calls'] }),
  });
}

/** Bold call on (moves it here from any other match this round) or off. */
export function useSetBold(comp: CompId) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: ({ match, on }: { match: number; on: boolean }) => rpc('set_bold', { p_match: match, p_on: on }),
    onMutate: ({ match, on }) => {
      // optimistic: one bold call per round, so the others in this round go off
      const key = ['predictions', comp, userId];
      const prev = qc.getQueryData<Map<number, Prediction>>(key);
      if (prev) {
        const round = (id: number) => qc.getQueriesData<{ id: number; matchday: number | null }[]>({ queryKey: ['matches'] }).flatMap(([, l]) => l ?? []).find((m) => m.id === id)?.matchday;
        const md = round(match);
        const next = new Map(prev);
        for (const [id, p] of next) if (on && id !== match && p.bold && round(id) === md) next.set(id, { ...p, bold: false });
        const mine = next.get(match);
        if (mine) next.set(match, { ...mine, bold: on });
        qc.setQueryData(key, next);
      }
      return { prev, key };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(ctx.key, ctx.prev); },
    onSettled: () => qc.invalidateQueries({ queryKey: ['predictions', comp] }),
  });
}
