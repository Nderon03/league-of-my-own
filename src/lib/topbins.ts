/**
 * TOP BINS data: today's ten shots, kicking off a question (which starts its clock on the server),
 * answering, the tables and your record. All timing is the server's: reloading doesn't buy time.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rpc } from './api';
import { useAuth } from '@/providers/AuthProvider';

export type Difficulty = 'easy' | 'medium' | 'hard';
export interface Shot {
  slot: number; difficulty: Difficulty; category: string; comp: 'PL' | 'CL';
  state: 'todo' | 'live' | 'done';
  correct: boolean | null; points: number;
  prompt: string | null; options: string[] | null; choice: number | null;
  answer: number | null; fact: string | null; ends_at: string | null;
}
export interface Today { day: string; now: string; clock: number; players: number; shots: Shot[] }
export interface Kicked { slot: number; difficulty: Difficulty; category: string; comp: 'PL' | 'CL'; prompt: string; options: string[]; ends_at: string; now: string; answered: boolean }
export interface Answer { correct: boolean; late: boolean; points: number; run: number; answer: number; fact: string | null; secs: number; share: number | null }
export interface TBRow { user_id: string; display_name: string; username: string; points: number; correct: number; played: number }
export interface TBMe { days: number; points: number; best: number; perfect: number; streak: number }

export const DIFF_POINTS: Record<Difficulty, number> = { easy: 100, medium: 150, hard: 200 };

export function useTBToday() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['tb-today', userId], enabled: !!userId, queryFn: () => rpc<Today>('tb_today') });
}

export function useTBKickoff() {
  return useMutation({ mutationFn: (slot: number) => rpc<Kicked>('tb_kickoff', { p_slot: slot }) });
}

export function useTBAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slot, choice }: { slot: number; choice: number | null }) => rpc<Answer>('tb_answer', { p_slot: slot, p_choice: choice }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['tb-board'] });
      qc.invalidateQueries({ queryKey: ['tb-me'] });
    },
  });
}

/** Today (days = 1) or the last seven days, for everyone or a group. */
export function useTBBoard(group: string | null, days: 1 | 7) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['tb-board', group, days],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async () => (await rpc<TBRow[]>('tb_leaderboard', { p_day: null, p_group: group, p_days: days }))
      .map((r) => ({ ...r, points: Number(r.points), correct: Number(r.correct), played: Number(r.played) })),
  });
}

export function useTBMe() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['tb-me', userId], enabled: !!userId, queryFn: () => rpc<TBMe>('tb_me') });
}

/** The result as emoji, for sharing: ⚽ in the top bins, ❌ off the bar. */
export function shareText(day: string, shots: { correct: boolean | null }[], total: number): string {
  return `TOP BINS ${day}\n${shots.map((s) => (s.correct ? '⚽' : '❌')).join('')}\n${shots.filter((s) => s.correct).length}/10 · ${total} pts\nLeague of My Own`;
}
