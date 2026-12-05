import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { q, rpc } from './api';
import type { CompId, Competition, Group, Match, PickCategory, Player, Prediction, Profile, SeasonPick, SeasonResult, TableRow, Team } from './types';
import { levelFor, matchPoints, totalXp, XP_PER_EXACT, XP_PER_MATCH, XP_PER_POINT, type Scored } from './progress';
import { tierFor, type Tier } from '@/components/TierFrame';
import { streakFor } from './social';
import { useAuth } from '@/providers/AuthProvider';
import { enqueue, flush, isOffline, settle, waiting, useOutboxState } from './outbox';

// ── Competitions, clubs and fixtures ──────────────────────────────────────────────────────────
export function useCompetitions() {
  return useQuery({
    queryKey: ['competitions'],
    staleTime: 5 * 60_000,
    queryFn: async () => new Map((await q<Competition[]>(supabase.from('competitions').select('*'))).map((c) => [c.id, c])),
  });
}
export function useCompetition(id: CompId) {
  const all = useCompetitions();
  return { ...all, data: all.data?.get(id) };
}

/** Every club (both competitions), by id. */
export function useTeams() {
  return useQuery({
    queryKey: ['teams'],
    staleTime: 60 * 60_000,
    queryFn: async () => new Map((await q<Team[]>(supabase.from('teams').select('*'))).map((t) => [t.id, t])),
  });
}

/** The clubs in one competition, A–Z. */
export function useCompTeams(comp: CompId) {
  const teams = useTeams();
  const ids = useQuery({
    queryKey: ['comp-teams', comp],
    staleTime: 60 * 60_000,
    queryFn: async () => (await q<{ team_id: number }[]>(supabase.from('team_competitions').select('team_id').eq('competition_id', comp))).map((r) => r.team_id),
  });
  const data = useMemo(
    () => (ids.data ?? []).map((id) => teams.data?.get(id)).filter((t): t is Team => !!t).sort((a, b) => a.short_name.localeCompare(b.short_name)),
    [ids.data, teams.data],
  );
  return { data, isLoading: ids.isLoading || teams.isLoading };
}

/** Every player at the clubs in a competition (for top scorer, assists, golden glove). */
export function usePlayers(comp: CompId, enabled = true) {
  const { data: teams } = useCompTeams(comp);
  const ids = teams.map((t) => t.id);
  return useQuery({
    queryKey: ['players', comp, ids.length],
    enabled: enabled && ids.length > 0,
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const out: Player[] = [];
      for (let from = 0; ; from += 1000) {
        const page = await q<Player[]>(supabase.from('players').select('*').in('team_id', ids).order('id').range(from, from + 999));
        out.push(...page);
        if (page.length < 1000) break;
      }
      return out;
    },
  });
}

/** Every fixture of a competition's season, in kick-off order. Refreshed every minute while open. */
export function useMatches(comp: CompId, season: number | undefined) {
  return useQuery({
    queryKey: ['matches', comp, season],
    enabled: !!season,
    // every 30 seconds while a game's on, so the clock and score keep up; else every minute
    refetchInterval: (query) => ((query.state.data as Match[] | undefined)?.some((m) => m.status === 'IN_PLAY' || m.status === 'PAUSED') ? 30_000 : 60_000),
    queryFn: async () => {
      const out: Match[] = [];
      for (let from = 0; ; from += 1000) {
        const page = await q<Match[]>(supabase.from('matches').select('*').eq('competition_id', comp).eq('season', season!).order('kickoff').order('id').range(from, from + 999));
        out.push(...page);
        if (page.length < 1000) break;
      }
      return out;
    },
  });
}

// ── Predictions ───────────────────────────────────────────────────────────────────────────────
export function useMyPredictions(comp: CompId) {
  const { userId } = useAuth();
  const query = useMyPredictionsFromServer(comp, userId);
  // scores still waiting to send (offline) show as made
  const { items } = useOutboxState();
  const data = useMemo(() => {
    const mine = items.filter((i) => i.user === userId && i.key.startsWith(`pred:${comp}:`));
    if (!query.data || !mine.length) return query.data;
    const next = new Map(query.data);
    for (const i of mine) {
      const match = Number(i.args.p_match);
      if (i.fn === 'clear_prediction') next.delete(match);
      else next.set(match, { user_id: userId!, match_id: match, home: Number(i.args.p_home), away: Number(i.args.p_away), predicted_at: new Date(i.at).toISOString() });
    }
    return next;
  }, [query.data, items, userId, comp]);
  return { ...query, data };
}

function useMyPredictionsFromServer(comp: CompId, userId: string | null) {
  return useQuery({
    queryKey: ['predictions', comp, userId],
    enabled: !!userId,
    queryFn: async () => {
      const rows = await q<(Prediction & { matches: { competition_id: string } | null })[]>(
        supabase.from('predictions').select('user_id, match_id, home, away, predicted_at, bold, matches!inner(competition_id)').eq('user_id', userId!).eq('matches.competition_id', comp),
      );
      return new Map(rows.map(({ matches: _m, ...p }) => [p.match_id, p as Prediction]));
    },
  });
}

/** "Arsenal v Chelsea", from what's already loaded (for the offline banner). */
function matchLabel(qc: ReturnType<typeof useQueryClient>, id: number): string {
  const teams = qc.getQueryData<Map<number, Team>>(['teams']);
  for (const [, list] of qc.getQueriesData<Match[]>({ queryKey: ['matches'] })) {
    const m = list?.find((x) => x.id === id);
    if (m) return `${teams?.get(m.home_team_id ?? -1)?.short_name ?? 'Home'} v ${teams?.get(m.away_team_id ?? -1)?.short_name ?? 'Away'}`;
  }
  return 'A match';
}

/** What a pick mutation gives back when it was kept on the device (offline). */
export const QUEUED = { queued: true } as const;

/** Send it; if you're offline, keep it on this device to send when you're back. */
async function sendOrKeep(fn: string, args: Record<string, unknown>, key: string, user: string, label: string) {
  // something older is still waiting: go behind it, then send the lot in order
  if (await waiting(user)) {
    await enqueue({ key, user, fn, args, label });
    await flush(user, (f, a) => rpc(f, a));
    return (await waiting(user, key)) ? QUEUED : null;
  }
  try {
    const r = await rpc(fn, args);
    settle(key);
    return r;
  } catch (e) {
    if (!isOffline(e)) throw e;
    await enqueue({ key, user, fn, args, label });
    return QUEUED;
  }
}

/** A score shows straight away and stays; the server's answer replaces it a moment later. */
export function useSubmitPrediction(comp: CompId) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['predictions', comp, userId];
  return useMutation({
    // runs offline too: sendOrKeep keeps it on the device until you're back
    networkMode: 'always',
    mutationFn: (v: { match: number; home: number; away: number }) => sendOrKeep('submit_prediction', { p_match: v.match, p_home: v.home, p_away: v.away }, `pred:${comp}:${v.match}`, userId!, matchLabel(qc, v.match)),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Map<number, Prediction>>(key);
      const next = new Map(before ?? []);
      next.set(v.match, { user_id: userId!, match_id: v.match, home: v.home, away: v.away, predicted_at: new Date().toISOString() });
      qc.setQueryData(key, next);
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: ['predictions', comp] }),
  });
}

export function useClearPrediction(comp: CompId) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['predictions', comp, userId];
  return useMutation({
    // runs offline too: sendOrKeep keeps it on the device until you're back
    networkMode: 'always',
    mutationFn: (match: number) => sendOrKeep('clear_prediction', { p_match: match }, `pred:${comp}:${match}`, userId!, matchLabel(qc, match)),
    onMutate: async (match) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Map<number, Prediction>>(key);
      const next = new Map(before ?? []);
      next.delete(match);
      qc.setQueryData(key, next);
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: ['predictions', comp] }),
  });
}

/** How everyone called a match (only once it's kicked off). */
export function usePredictionSplit(match: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['split', match],
    enabled: !!match && enabled,
    queryFn: async () => (await rpc<{ home_wins: number; draws: number; away_wins: number; total: number }[]>('prediction_split', { p_match: match }))[0] ?? null,
  });
}

/** What your friends and group-mates predicted for one match (visible once it's kicked off). */
export function useMatchPredictions(match: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['match-predictions', match],
    enabled: !!match && enabled,
    queryFn: () => q<Prediction[]>(supabase.from('predictions').select('user_id, match_id, home, away, predicted_at').eq('match_id', match!)),
  });
}

// ── The table ─────────────────────────────────────────────────────────────────────────────────
/** Everyone (or a group) for a competition: the whole season, or one matchday. */
export function useLeaderboard(comp: CompId, group: string | null, matchday: number | null = null, enabled = true) {
  return useQuery({
    queryKey: ['leaderboard', comp, group, matchday],
    enabled,
    refetchInterval: 120_000,
    queryFn: async () => (await rpc<TableRow[]>('leaderboard', { p_competition: comp, p_group: group, p_matchday: matchday }))
      .map((r) => ({ ...r, points: Number(r.points), match_points: Number(r.match_points), season_points: Number(r.season_points), exact: Number(r.exact), results: Number(r.results), predicted: Number(r.predicted) })),
  });
}

// ── Season predictions ────────────────────────────────────────────────────────────────────────
export function usePickCategories(comp: CompId) {
  return useQuery({
    queryKey: ['categories', comp],
    staleTime: 60 * 60_000,
    queryFn: () => q<PickCategory[]>(supabase.from('pick_categories').select('*').eq('competition_id', comp).order('sort')),
  });
}

export function useMySeasonPicks(comp: CompId) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['season-picks', comp, userId],
    enabled: !!userId,
    queryFn: () => q<SeasonPick[]>(supabase.from('season_picks').select('*').eq('competition_id', comp).eq('user_id', userId!)),
  });
}

/** Everyone's season predictions (the database shows them only once they've locked). */
export function useAllSeasonPicks(comp: CompId, enabled: boolean) {
  return useQuery({
    queryKey: ['all-season-picks', comp],
    enabled,
    queryFn: () => q<SeasonPick[]>(supabase.from('season_picks').select('*').eq('competition_id', comp)),
  });
}

export function useSeasonResults(comp: CompId) {
  return useQuery({
    queryKey: ['season-results', comp],
    queryFn: async () => new Map((await q<SeasonResult[]>(supabase.from('season_results').select('*').eq('competition_id', comp))).map((r) => [r.category, r])),
  });
}

export function useSubmitSeasonPick(comp: CompId) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['season-picks', comp, userId];
  return useMutation({
    // runs offline too: sendOrKeep keeps it on the device until you're back
    networkMode: 'always',
    mutationFn: (v: { category: string; slot: number; choice: number }) => sendOrKeep('submit_season_pick', { p_competition: comp, p_category: v.category, p_slot: v.slot, p_choice: v.choice }, `season:${comp}:${v.category}:${v.slot}`, userId!, 'A season prediction'),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<SeasonPick[]>(key);
      // the same choice moves out of any other slot in the category, like the database does
      const rest = (before ?? []).filter((p) => !(p.category === v.category && (p.slot === v.slot || p.choice === v.choice)));
      qc.setQueryData(key, [...rest, { user_id: userId!, competition_id: comp, category: v.category, slot: v.slot, choice: v.choice, picked_at: new Date().toISOString() }]);
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: ['season-picks', comp] }),
  });
}

export function useClearSeasonPick(comp: CompId) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['season-picks', comp, userId];
  return useMutation({
    // runs offline too: sendOrKeep keeps it on the device until you're back
    networkMode: 'always',
    mutationFn: (v: { category: string; slot: number }) => sendOrKeep('clear_season_pick', { p_competition: comp, p_category: v.category, p_slot: v.slot }, `season:${comp}:${v.category}:${v.slot}`, userId!, 'A season prediction'),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<SeasonPick[]>(key);
      qc.setQueryData(key, (before ?? []).filter((p) => !(p.category === v.category && p.slot === v.slot)));
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: ['season-picks', comp] }),
  });
}

// ── Careers: XP, level, streaks (from settled predictions) ────────────────────────────────────
/** Anyone's settled predictions, both competitions (yours, or anyone's once kicked off). */
export function useScoredOf(userId: string | undefined) {
  return useQuery({
    queryKey: ['scored', userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async () => {
      const rows = await q<{ match_id: number; home: number; away: number; matches: Match }[]>(
        supabase.from('predictions').select('match_id, home, away, matches!inner(*)').eq('user_id', userId!),
      );
      return rows
        .filter((r) => r.matches.status === 'FINISHED' && r.matches.home_goals !== null && r.matches.away_goals !== null)
        .map((r): Scored => ({
          match_id: r.match_id, competition_id: r.matches.competition_id, season: r.matches.season, matchday: r.matches.matchday, kickoff: r.matches.kickoff, stage: r.matches.stage,
          ph: r.home, pa: r.away, h: r.matches.home_goals!, a: r.matches.away_goals!,
        }))
        .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
    },
  });
}

/** Every finished matchday so far, oldest first, as "PL-12" keys (for streaks). */
export function useFinishedMatchdays() {
  return useQuery({
    queryKey: ['finished-matchdays'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const rows = await q<{ competition_id: string; season: number; matchday: number | null; kickoff: string; status: string }[]>(
        supabase.from('matches').select('competition_id, season, matchday, kickoff, status').not('matchday', 'is', null).lte('kickoff', new Date().toISOString()).order('kickoff').range(0, 4999),
      );
      // a matchday is finished once every match in it that's been played is in, and it's in the past
      const last = new Map<string, number>();
      const open = new Set<string>();
      for (const r of rows) {
        const k = `${r.competition_id}-${r.season}-${r.matchday}`;
        last.set(k, Math.max(last.get(k) ?? 0, Date.parse(r.kickoff)));
        if (['IN_PLAY', 'PAUSED', 'LIVE'].includes(r.status)) open.add(k);
      }
      return [...last.entries()].filter(([k]) => !open.has(k)).sort((a, b) => a[1] - b[1]).map(([k]) => k);
    },
  });
}

export function useCareer(userId: string | undefined) {
  const scored = useScoredOf(userId);
  const days = useFinishedMatchdays();
  const rows = scored.data ?? [];
  return useMemo(() => ({
    rows,
    info: levelFor(totalXp(rows)),
    streak: streakFor(rows, days.data ?? []),
    isLoading: scored.isLoading,
  }), [rows, days.data, scored.isLoading]);
}

/** Someone's public profile: name, username, card. */
export function usePlayerProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['player', userId],
    enabled: !!userId,
    queryFn: () => q<Omit<Profile, 'is_admin' | 'name_set'>>(
      supabase.from('profiles').select('id, display_name, username, showcase, created_at, kit, crest, shirt_number, tagline, fav_team, card_art, card_pattern, card_effect, card_title').eq('id', userId!).single(),
    ),
  });
}

// ── Groups ────────────────────────────────────────────────────────────────────────────────────
export interface MyGroup extends Group { members: number; isHost: boolean }

export function useMyGroups() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['groups', userId],
    enabled: !!userId,
    queryFn: async () => {
      const ms = await q<{ group_id: string; role: string; groups: Group }[]>(supabase.from('memberships').select('group_id, role, groups(*)').eq('user_id', userId!).is('left_at', null));
      const ids = ms.map((m) => m.group_id);
      const counts = ids.length ? await q<{ group_id: string }[]>(supabase.from('memberships').select('group_id').in('group_id', ids).is('left_at', null)) : [];
      return ms.map((m) => ({ ...m.groups, isHost: m.role === 'owner', members: counts.filter((x) => x.group_id === m.group_id).length })) as MyGroup[];
    },
  });
}

export function useGroup(id: string | undefined) {
  return useQuery({
    queryKey: ['group', id],
    enabled: !!id && id !== 'global',
    queryFn: async () => {
      const group = await q<Group>(supabase.from('groups').select('*').eq('id', id!).single());
      const members = await q<{ user_id: string; role: string; joined_at: string; profiles: Pick<Profile, 'id' | 'display_name' | 'username'> }[]>(
        supabase.from('memberships').select('user_id, role, joined_at, profiles(id, display_name, username)').eq('group_id', id!).is('left_at', null),
      );
      return { group, members };
    },
  });
}

/** Everyone in your groups. */
export function useGroupMates() {
  const groups = useMyGroups();
  const ids = (groups.data ?? []).map((g) => g.id);
  return useQuery({
    queryKey: ['group-mates', ids.join(',')],
    enabled: ids.length > 0,
    queryFn: async () => [...new Set((await q<{ user_id: string }[]>(supabase.from('memberships').select('user_id').in('group_id', ids).is('left_at', null))).map((m) => m.user_id))],
  });
}

// ── Friends ───────────────────────────────────────────────────────────────────────────────────
export interface Friendships { friends: string[]; incoming: string[]; outgoing: string[] }

/** Your friends, requests waiting for you, and requests you've sent. */
export function useFriendships() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['friendships', userId],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<Friendships> => {
      const rows = await q<{ user_a: string; user_b: string; requested_by: string; status: string }[]>(supabase.from('friendships').select('user_a, user_b, requested_by, status'));
      const other = (r: { user_a: string; user_b: string }) => (r.user_a === userId ? r.user_b : r.user_a);
      return {
        friends: rows.filter((r) => r.status === 'accepted').map(other),
        incoming: rows.filter((r) => r.status === 'pending' && r.requested_by !== userId).map(other),
        outgoing: rows.filter((r) => r.status === 'pending' && r.requested_by === userId).map(other),
      };
    },
  });
}

export function useFriendAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { action: 'request' | 'accept' | 'decline' | 'remove'; user: string }) =>
      v.action === 'request' ? rpc('friend_request', { p_user: v.user })
        : v.action === 'remove' ? rpc('friend_remove', { p_user: v.user })
        : rpc('friend_respond', { p_user: v.user, p_accept: v.action === 'accept' }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['friendships'] }),
  });
}

/** Names (and kit) for a list of people. */
export function useNames(ids: string[]) {
  const key = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['names-of', key],
    enabled: ids.length > 0,
    queryFn: () => q<{ id: string; display_name: string; username: string; kit: string | null; crest: string | null }[]>(
      supabase.from('profiles').select('id, display_name, username, kit, crest').in('id', ids),
    ),
  });
}

/** Find someone to add, by username or name. */
export function useFindPeople(term: string) {
  const { userId } = useAuth();
  const t = term.trim().replace(/[^\p{L}\p{N} .'_-]/gu, '').slice(0, 30);
  return useQuery({
    queryKey: ['find-people', t],
    enabled: t.length >= 2,
    queryFn: () => q<{ id: string; display_name: string; username: string }[]>(
      supabase.from('profiles').select('id, display_name, username').or(`username.ilike.%${t}%,display_name.ilike.%${t}%`).neq('id', userId!).limit(8),
    ),
  });
}

/** Settled predictions for a set of people in one competition (for a group's season awards). */
export function useScoredFor(userIds: string[], comp: CompId, season: number | undefined) {
  const key = [...userIds].sort().join(',');
  return useQuery({
    queryKey: ['scored-for', key, comp, season],
    enabled: userIds.length > 0 && !!season,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const rows = await q<{ user_id: string; match_id: number; home: number; away: number; matches: Match }[]>(
        supabase.from('predictions').select('user_id, match_id, home, away, matches!inner(*)').in('user_id', userIds).eq('matches.competition_id', comp).eq('matches.season', season!).eq('matches.status', 'FINISHED').range(0, 9999),
      );
      const out = new Map<string, Scored[]>(userIds.map((u) => [u, []]));
      for (const r of rows) {
        if (r.matches.home_goals === null || r.matches.away_goals === null) continue;
        out.get(r.user_id)?.push({ match_id: r.match_id, competition_id: comp, season: r.matches.season, matchday: r.matches.matchday, kickoff: r.matches.kickoff, stage: r.matches.stage, ph: r.home, pa: r.away, h: r.matches.home_goals, a: r.matches.away_goals });
      }
      return out;
    },
  });
}

// ── Matchday extras ───────────────────────────────────────────────────────────────────────────
export interface MatePick { user_id: string; name: string; home: number; away: number }

/** Your friends' and group-mates' picks for the games that have kicked off (hidden before that). */
export function useMatesPicks(matchIds: number[]) {
  const { userId } = useAuth();
  const friends = useFriendships();
  const mates = useGroupMates();
  const people = useMemo(() => [...new Set([...(friends.data?.friends ?? []), ...(mates.data ?? [])])].filter((u) => u !== userId), [friends.data, mates.data, userId]);
  const names = useNames(people);
  const key = [...matchIds].sort((a, b) => a - b).join(',');
  const picks = useQuery({
    queryKey: ['mates-picks', key, people.join(',')],
    enabled: matchIds.length > 0 && people.length > 0,
    refetchInterval: 300_000,
    queryFn: () => q<Prediction[]>(supabase.from('predictions').select('user_id, match_id, home, away, predicted_at').in('match_id', matchIds).in('user_id', people)),
  });
  return useMemo(() => {
    const nameOf = new Map((names.data ?? []).map((n) => [n.id, n.display_name || n.username]));
    const out = new Map<number, MatePick[]>();
    for (const p of picks.data ?? []) {
      const list = out.get(p.match_id) ?? [];
      list.push({ user_id: p.user_id, name: nameOf.get(p.user_id) ?? '…', home: p.home, away: p.away });
      out.set(p.match_id, list);
    }
    return out;
  }, [picks.data, names.data]);
}

/** Where you stand in your (biggest) group this season: "2nd in Sunday League · 3 pts off top". */
export function useMyGroupStanding(comp: CompId) {
  const { userId } = useAuth();
  const groups = useMyGroups();
  const group = [...(groups.data ?? [])].sort((a, b) => b.members - a.members)[0];
  const board = useLeaderboard(comp, group?.id ?? null, null, !!group);
  return useMemo(() => {
    if (groups.isLoading) return { state: 'loading' as const };
    if (!group) return { state: 'none' as const };
    const rows = board.data ?? [];
    const i = rows.findIndex((r) => r.user_id === userId);
    if (i < 0) return { state: 'loading' as const };
    const me = rows[i];
    // shared places: everyone on the same points is the same position
    const rank = rows.filter((r) => r.points > me.points).length + 1;
    const top = rows[0].points;
    const second = rows.find((r) => r.user_id !== userId)?.points ?? me.points;
    return { state: 'ok' as const, group, rank, size: rows.length, behind: top - me.points, clear: rank === 1 ? me.points - second : 0 };
  }, [groups.isLoading, group, board.data, userId]);
}

/** Each person's card tier (from their XP), for the rings round badges in tables and lists. */
export function useTiers(ids: string[]) {
  const key = [...new Set(ids)].sort().join(',');
  const q2 = useQuery({
    queryKey: ['tiers-of', key],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const rows = await q<{ user_id: string; home: number; away: number; matches: { home_goals: number | null; away_goals: number | null } }[]>(
        supabase.from('predictions').select('user_id, home, away, matches!inner(home_goals, away_goals, status)').in('user_id', key.split(',')).eq('matches.status', 'FINISHED').range(0, 49999),
      );
      const xp = new Map<string, number>();
      for (const r of rows) {
        const { home_goals: h, away_goals: a } = r.matches;
        if (h === null || a === null) continue;
        const p = matchPoints(r.home, r.away, h, a);
        xp.set(r.user_id, (xp.get(r.user_id) ?? 0) + XP_PER_MATCH + XP_PER_POINT * p + (p === 5 ? XP_PER_EXACT : 0));
      }
      return new Map([...xp].map(([u, x]) => { const l = levelFor(x); return [u, tierFor(l.level, l.legendLaps)] as const; }));
    },
  });
  return q2.data ?? new Map<string, Tier>();
}
