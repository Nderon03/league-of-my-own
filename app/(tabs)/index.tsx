/**
 * MATCHDAY: every fixture in the round, split-colour cards, set your score and it saves itself.
 * Premier League under purple skies, the Champions League under the stars.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { COMP_THEME, c, font, radius, space } from '@/theme/tokens';
import { useComp } from '@/lib/compStore';
import { useCompetition, useMatches, useMyPredictions, useMySeasonPicks, usePickCategories, useSubmitPrediction, useTeams } from '@/lib/data';
import { byDay, countdown, currentRoundIndex, roundsOf, summarise, type Round } from '@/lib/matchday';
import { CompBackdrop, CompSwitch, PointsKey } from '@/components/Stadium';
import { MatchCard } from '@/components/MatchCard';
import { Wordmark } from '@/components/Logo';
import { ErrorText, LoadError } from '@/components/ui';
import { useNow } from '@/lib/format';

export default function MatchdayScreen() {
  const [comp, setComp] = useComp();
  const insets = useSafeAreaInsets();
  const theme = COMP_THEME[comp];
  const qc = useQueryClient();
  const now = useNow(30_000);
  const competition = useCompetition(comp);
  const matches = useMatches(comp, competition.data?.season);
  const teams = useTeams();
  const preds = useMyPredictions(comp);
  const submit = useSubmitPrediction(comp);
  const rounds = useMemo(() => roundsOf(matches.data ?? []), [matches.data]);

  // which round you're on, per competition (switching back keeps your place)
  const [picked, setPicked] = useState<Record<string, number>>({});
  const current = useMemo(() => currentRoundIndex(rounds, now), [rounds]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = Math.min(picked[comp] ?? current, Math.max(0, rounds.length - 1));
  const round = rounds[index];
  const go = (i: number) => setPicked((p) => ({ ...p, [comp]: Math.max(0, Math.min(rounds.length - 1, i)) }));

  // a quick fade as the round changes, so it feels like turning a page
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    fade.setValue(0.25);
    Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [round?.key, comp, fade]);

  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  };
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg[1] }}>
      <CompBackdrop comp={comp} />
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingBottom: space(16), paddingHorizontal: space(4), gap: space(4), maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#FFFFFF" />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: space(3) }}>
          <Wordmark size={18} />
          <CompSwitch value={comp} onChange={(v) => { setComp(v); scroll.current?.scrollTo({ y: 0, animated: false }); }} />
        </View>

        {matches.isError ? <LoadError error={matches.error} onRetry={() => matches.refetch()} /> : null}
        {submit.isError ? <ErrorText error={submit.error} /> : null}

        {round ? (
          <>
            <RoundPicker rounds={rounds} index={index} onPick={go} accent={theme.accent} current={current} />
            <Animated.View style={{ gap: space(4), opacity: fade }}>
              <Summary round={round} preds={preds.data ?? new Map()} now={now} accent={theme.accent} />
              <SeasonNudge comp={comp} now={now} />
              {byDay(round.matches).map((d) => (
                <View key={d.day} style={{ gap: space(2) }}>
                  <Text style={st.day}>{d.day.toUpperCase()}</Text>
                  {d.matches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      home={m.home_team_id ? teams.data?.get(m.home_team_id) : undefined}
                      away={m.away_team_id ? teams.data?.get(m.away_team_id) : undefined}
                      prediction={preds.data?.get(m.id)}
                      now={now}
                      stars={comp === 'CL'}
                      onPredict={(h, a) => submit.mutate({ match: m.id, home: h, away: a })}
                      onOpen={() => router.push(`/match/${m.id}`)}
                    />
                  ))}
                </View>
              ))}
              <PointsKey />
            </Animated.View>
          </>
        ) : matches.isLoading || competition.isLoading ? (
          <SkeletonCards />
        ) : (
          <View style={st.empty}>
            <Ionicons name="calendar-outline" size={28} color="#FFFFFF" />
            <Text style={st.emptyTitle}>No fixtures yet</Text>
            <Text style={st.emptyBody}>They appear here as soon as they’re announced.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

/** ‹ MATCHDAY 14 › with a strip of every round underneath. */
function RoundPicker({ rounds, index, onPick, accent, current }: { rounds: Round[]; index: number; onPick: (i: number) => void; accent: string; current: number }) {
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const CHIP = 52;
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, index * (CHIP + 6) - 120), animated: true });
  }, [index]);
  const r = rounds[index];
  return (
    <View style={{ gap: space(2) }}>
      <View style={st.roundHead}>
        <Pressable accessibilityLabel="Previous round" onPress={() => onPick(index - 1)} disabled={index === 0} hitSlop={10} style={[st.arrow, index === 0 && { opacity: 0.3 }]}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={st.roundLabel} numberOfLines={1}>{r.label.toUpperCase()}</Text>
          {index !== current ? (
            <Pressable onPress={() => onPick(current)} hitSlop={6}>
              <Text style={[st.backToNow, { color: accent }]}>Back to this week</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable accessibilityLabel="Next round" onPress={() => onPick(index + 1)} disabled={index === rounds.length - 1} hitSlop={10} style={[st.arrow, index === rounds.length - 1 && { opacity: 0.3 }]}>
          <Ionicons name="chevron-forward" size={22} color="#FFFFFF" />
        </Pressable>
      </View>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
        {rounds.map((x, i) => {
          const on = i === index;
          return (
            <Pressable key={x.key} onPress={() => onPick(i)} accessibilityLabel={x.label} style={[st.chip, { width: CHIP }, on && { backgroundColor: accent, borderColor: accent }]}>
              <Text style={[st.chipText, on && { color: '#14031C' }]}>{x.short.replace('MD', '')}</Text>
              {i === current ? <View style={[st.nowDot, { backgroundColor: on ? '#14031C' : accent }]} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Summary({ round, preds, now, accent }: { round: Round; preds: Map<number, import('@/lib/types').Prediction>; now: number; accent: string }) {
  const s = summarise(round, preds, now);
  const pct = s.total ? s.predicted / s.total : 0;
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(bar, { toValue: pct, useNativeDriver: false, speed: 10, bounciness: 4 }).start();
  }, [pct, bar]);
  return (
    <View style={st.summary}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={st.sumLabel}>{s.open ? 'PREDICTED' : 'YOUR ROUND'}</Text>
          <Text style={st.sumBig}>
            {s.open ? `${s.predicted}/${s.total}` : `${s.points} pts`}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {s.nextKickoff ? (
            <>
              <Text style={st.sumLabel}>NEXT KICK-OFF</Text>
              <Text style={[st.sumMid, { color: accent }]}>in {countdown(s.nextKickoff - now)}</Text>
            </>
          ) : (
            <>
              <Text style={st.sumLabel}>{s.settled === s.total ? 'FINAL' : 'SO FAR'}</Text>
              <Text style={st.sumMid}>{s.exact} exact · {s.results} right</Text>
            </>
          )}
        </View>
      </View>
      <View style={st.track}>
        <Animated.View style={[st.fill, { backgroundColor: accent, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
      {s.openUnpredicted > 0 ? (
        <Text style={st.sumNote}>{s.openUnpredicted} still to call — tap + on a card to start.</Text>
      ) : s.open > 0 ? (
        <Text style={st.sumNote}>All in. You can change any score until its kick-off.</Text>
      ) : null}
    </View>
  );
}

/** "Season predictions lock in 27d: 3 of 7 made" while they're open. */
function SeasonNudge({ comp, now }: { comp: 'PL' | 'CL'; now: number }) {
  const competition = useCompetition(comp);
  const cats = usePickCategories(comp);
  const picks = useMySeasonPicks(comp);
  const lock = competition.data ? Date.parse(competition.data.picks_lock_at) : 0;
  if (!lock || lock <= now || !cats.data) return null;
  const slots = cats.data.reduce((n, x) => n + x.slots, 0);
  const made = picks.data?.length ?? 0;
  if (made >= slots) return null;
  return (
    <Pressable onPress={() => router.push('/season')} style={st.nudge} accessibilityRole="button">
      <Ionicons name="trophy" size={20} color={c.gold} />
      <View style={{ flex: 1 }}>
        <Text style={st.nudgeTitle}>Season predictions lock in {countdown(lock - now)}</Text>
        <Text style={st.nudgeBody}>{made} of {slots} made: {comp === 'PL' ? 'champions, top four, the drop, golden boot…' : 'winners, finalists, top scorer, assists'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
    </Pressable>
  );
}

function SkeletonCards() {
  const v = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 0.8, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 0.4, duration: 700, useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [v]);
  return <>{[0, 1, 2, 3].map((i) => <Animated.View key={i} style={{ height: 132, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.08)', opacity: v }} />)}</>;
}

const st = StyleSheet.create({
  day: { fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 1.4, color: 'rgba(255,255,255,0.72)', marginTop: space(1) },
  roundHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  roundLabel: { fontFamily: font.displayHeavy, fontSize: 28, color: '#FFFFFF', letterSpacing: 0.5 },
  backToNow: { fontFamily: font.bodySemi, fontSize: 12, textDecorationLine: 'underline' },
  chip: { height: 34, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: font.mono, fontSize: 13, color: '#FFFFFF' },
  nowDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2 },
  summary: { backgroundColor: 'rgba(0,0,0,0.32)', borderRadius: radius.lg, padding: space(4), gap: space(2), borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  sumLabel: { fontFamily: font.mono, fontSize: 10, color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  sumBig: { fontFamily: font.displayHeavy, fontSize: 30, color: '#FFFFFF' },
  sumMid: { fontFamily: font.bodySemi, fontSize: 15, color: '#FFFFFF' },
  sumNote: { fontFamily: font.body, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space(3), borderRadius: radius.lg, backgroundColor: 'rgba(245,196,81,0.14)', borderWidth: 1, borderColor: 'rgba(245,196,81,0.45)' },
  nudgeTitle: { fontFamily: font.bodySemi, fontSize: 15, color: '#FFFFFF' },
  nudgeBody: { fontFamily: font.body, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  empty: { alignItems: 'center', gap: 8, padding: space(8), borderRadius: radius.lg, backgroundColor: 'rgba(0,0,0,0.25)' },
  emptyTitle: { fontFamily: font.displayHeavy, fontSize: 20, color: '#FFFFFF' },
  emptyBody: { fontFamily: font.body, fontSize: 14, color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
});
