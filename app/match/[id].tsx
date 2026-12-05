/**
 * One match: the big card (predict here too, until kick-off), then — once it's kicked off — how
 * everyone called it, and what your friends and group-mates went for, with their points.
 * Nobody's prediction is visible before kick-off (the database enforces it).
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { q } from '@/lib/api';
import { useFriendships, useGroupMates, useMatchPredictions, useMyPredictions, useNames, usePredictionSplit, useSubmitPrediction, useTeams, useTiers } from '@/lib/data';
import { isFinished, pointsFor, stateOf } from '@/lib/matchday';
import { useNow, when } from '@/lib/format';
import { MatchCard, PointsBadge, sideColours } from '@/components/MatchCard';
import { MatchExtras } from '@/components/MatchExtras';
import { useDerbies, useMakeLiveCall, useMyBonuses, useMyClub, useMyLiveCalls, useSetBold } from '@/lib/bonuses';
import { derbyKey } from '@/lib/bonusRules';
import { KitBadge } from '@/components/Art';
import { TierRing } from '@/components/TierRing';
import { lookFor } from '@/lib/cosmetics';
import { Button, Card, ErrorText, Label, LoadError, Loading, Mono, P, Row, Screen, SectionHeader } from '@/components/ui';
import { peek } from '@/components/CardPeek';
import { useScoreDrafts } from '@/lib/drafts';
import { useAuth } from '@/providers/AuthProvider';
import type { Match, Prediction, Team } from '@/lib/types';
import { c, font, radius, space } from '@/theme/tokens';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = Number(id);
  const now = useNow(15_000);
  const match = useQuery({ queryKey: ['match', matchId], enabled: Number.isFinite(matchId), refetchInterval: 60_000, queryFn: () => q<Match>(supabase.from('matches').select('*').eq('id', matchId).single()) });
  const m = match.data;
  const teams = useTeams();
  const mine = useMyPredictions(m?.competition_id ?? 'PL');
  const submit = useSubmitPrediction(m?.competition_id ?? 'PL');
  const started = !!m && now >= Date.parse(m.kickoff);
  const split = usePredictionSplit(m?.id, started);
  const d = useScoreDrafts(mine.data);

  if (match.isLoading) return <Loading />;
  if (match.isError || !m) return <LoadError error={match.error} onRetry={() => match.refetch()} />;
  const home = m.home_team_id ? teams.data?.get(m.home_team_id) : undefined;
  const away = m.away_team_id ? teams.data?.get(m.away_team_id) : undefined;
  const [hc, ac] = sideColours(home, away);
  const s = split.data;
  const pct = (n: number) => (s && s.total ? Math.round((n / s.total) * 100) : 0);

  return (
    <Screen>
      <Stack.Screen options={{ title: home && away ? `${home.short_name} v ${away.short_name}` : 'Match' }} />
      <MatchCard
        match={m} home={home} away={away} prediction={mine.data?.get(m.id)} now={now} stars={m.competition_id === 'CL'}
        draft={d.drafts[m.id]} editing={d.editing ? d.editing.side ?? 'confirm' : null}
        onEdit={(side) => d.setEditing(side ? { id: m.id, side: side === 'confirm' ? null : side } : null)} onType={(side, n) => d.type(m.id, side, n)}
        confirmLabel={submit.isPending ? 'Sending' : 'Submit'}
        onConfirm={() => { const x = d.drafts[m.id]; if (x && x.h !== null && x.a !== null) submit.mutate({ match: m.id, home: x.h, away: x.a }, { onSuccess: () => { d.drop([m.id]); d.setEditing(null); } }); }}
        extras={<Extras m={m} home={home} away={away} prediction={d.drafts[m.id] ? undefined : mine.data?.get(m.id)} now={now} />}
      />
      <ErrorText error={submit.error} />
      <Mono size={11.5} color={c.faint} style={{ textAlign: 'center' }}>{when(m.kickoff).toUpperCase()}{stateOf(m, now) === 'open' ? ' · CHANGE IT UNTIL KICK-OFF' : ''}</Mono>

      {!started ? (
        <Card><P muted style={{ fontSize: 13.5 }}>Everyone’s predictions stay hidden until kick-off. Then you’ll see how they called it, and what your mates went for.</P></Card>
      ) : (
        <>
          <SectionHeader title="How everyone called it" action={s ? <Mono size={11.5} color={c.faint}>{s.total} PREDICTIONS</Mono> : null} />
          <Card style={{ gap: space(2.5) }}>
            {s && s.total ? (
              <>
                <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: c.borderStrong }}>
                  <View style={{ flex: s.home_wins, backgroundColor: hc }} />
                  <View style={{ flex: s.draws, backgroundColor: '#8A7A99' }} />
                  <View style={{ flex: s.away_wins, backgroundColor: ac }} />
                </View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View><Label>{home?.short_name ?? 'Home'} win</Label><Text style={{ fontFamily: font.mono, fontSize: 20, color: c.text }}>{pct(s.home_wins)}%</Text></View>
                  <View style={{ alignItems: 'center' }}><Label>Draw</Label><Text style={{ fontFamily: font.mono, fontSize: 20, color: c.text }}>{pct(s.draws)}%</Text></View>
                  <View style={{ alignItems: 'flex-end' }}><Label>{away?.short_name ?? 'Away'} win</Label><Text style={{ fontFamily: font.mono, fontSize: 20, color: c.text }}>{pct(s.away_wins)}%</Text></View>
                </Row>
              </>
            ) : <P muted style={{ fontSize: 13.5 }}>Nobody predicted this one.</P>}
          </Card>
          <Mates match={m} />
        </>
      )}
    </Screen>
  );
}

/** Your friends' and group-mates' predictions (and yours), best first once it's over. */
function Mates({ match }: { match: Match }) {
  const { userId } = useAuth();
  const fs = useFriendships();
  const mates = useGroupMates();
  const preds = useMatchPredictions(match.id, true);
  const circle = new Set([userId, ...(fs.data?.friends ?? []), ...(mates.data ?? [])]);
  const rows = (preds.data ?? []).filter((p) => circle.has(p.user_id));
  const names = useNames(rows.map((r) => r.user_id));
  const byId = new Map((names.data ?? []).map((n) => [n.id, n]));
  const tiers = useTiers(rows.map((r) => r.user_id));
  const done = isFinished(match);
  const sorted = [...rows].sort((a, b) => (done ? (pointsFor(match, b) ?? 0) - (pointsFor(match, a) ?? 0) : 0) || (a.user_id === userId ? -1 : b.user_id === userId ? 1 : 0));
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Your lot" action={<Mono size={11.5} color={c.faint}>FRIENDS & GROUPS</Mono>} />
      {sorted.length ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {sorted.map((p, i) => {
            const n = byId.get(p.user_id);
            const pts = done ? pointsFor(match, p) : null;
            return (
              <Pressable key={p.user_id} onPress={() => peek(p.user_id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: c.border, backgroundColor: p.user_id === userId ? c.primarySoft : 'transparent' }}>
                {(() => { const lk = lookFor(n ?? null, 1); return <TierRing tier={tiers.get(p.user_id)} size={30}><KitBadge kit={lk.kit} design={lk.design} name={n?.display_name ?? '?'} size={30} /></TierRing>; })()}
                <P style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>{n?.display_name ?? '…'}{p.user_id === userId ? ' · you' : ''}</P>
                <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}>
                  <Text style={{ fontFamily: font.mono, fontSize: 16, color: c.text }}>{p.home}–{p.away}</Text>
                </View>
                {pts !== null && pts !== undefined ? <PointsBadge points={pts} /> : null}
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <Card><P muted style={{ fontSize: 13.5 }}>None of your friends or group-mates predicted this one. Add some from the Tables tab.</P></Card>
      )}
    </View>
  );
}

function Extras({ m, home, away, prediction, now }: { m: Match; home?: Team; away?: Team; prediction?: Prediction; now: number }) {
  const { profile } = useAuth();
  const derbies = useDerbies();
  const club = useMyClub();
  const bonuses = useMyBonuses(m.competition_id, m.matchday);
  const calls = useMyLiveCalls(now >= Date.parse(m.kickoff) ? [m.id] : []);
  const makeCall = useMakeLiveCall();
  const setBold = useSetBold(m.competition_id);
  return (
    <>
      <MatchExtras
        match={m} home={home} away={away} prediction={prediction} now={now}
        derby={derbies.data?.get(derbyKey(m.home_team_id, m.away_team_id)) ?? null}
        club={!!club.data?.team_id && (club.data.team_id === m.home_team_id || club.data.team_id === m.away_team_id)}
        bonus={bonuses.data?.get(m.id)}
        liveCall={calls.data?.get(m.id) ?? null}
        onBold={(on) => setBold.mutate({ match: m.id, on })}
        onLiveCall={(call) => makeCall.mutate({ match: m.id, call })}
        accent={m.competition_id === 'CL' ? '#4F7BFF' : '#00FF85'}
        me={profile?.display_name}
        event={`${m.competition_id === 'CL' ? 'Champions League' : 'Premier League'}${m.matchday ? ` · Matchday ${m.matchday}` : ''}`}
      />
      {makeCall.error || setBold.error ? <View style={{ paddingHorizontal: 14, paddingBottom: 10 }}><ErrorText error={makeCall.error ?? setBold.error} /></View> : null}
    </>
  );
}
