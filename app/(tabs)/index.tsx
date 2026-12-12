/**
 * MATCHDAY: every fixture in the round (swipe for the next one). Call a score, tick Confirm on it,
 * then Submit sends all the confirmed ones at once.
 * Premier League under purple skies, the Champions League under the stars.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { COMP_THEME, c, font, radius, space, themed, fg, shade, wash } from '@/theme/tokens';
import { useKeepScroll } from '@/lib/keepScroll';
import { useComp } from '@/lib/compStore';
import { useCompetition, useMatches, useMatesPicks, useMyGroupStanding, useMyPredictions, useMySeasonPicks, usePickCategories, useSubmitPrediction, useTeams, QUEUED } from '@/lib/data';
import { useHint } from '@/lib/hints';
import { byDay, countdown, currentRoundIndex, dueSoon, foldable, isOpen, pointsFor, roundsOf, startRoundIndex, summarise, type Round } from '@/lib/matchday';
import { CompBackdrop, CompSwitch, PointsKey } from '@/components/Stadium';
import { MatchCard } from '@/components/MatchCard';
import { MatchExtras } from '@/components/MatchExtras';
import { useDerbies, useMyBonuses, useMyClub, useSetBold } from '@/lib/bonuses';
import { derbyKey } from '@/lib/bonusRules';
import { useAuth } from '@/providers/AuthProvider';
import { UnlockMoment } from '@/components/UnlockMoment';
import { ResultsMoment } from '@/components/ResultsMoment';
import { TopBinsPromo } from '@/components/TopBinsPromo';
import { BlitzPromo } from '@/blitz/BlitzPromo';
import { YourWeekHere } from '@/components/YourWeekHere';
import { ClubNews, PickYourClub } from '@/components/YourClub';
import { Intro } from '@/components/Intro';
import { WeekWin } from '@/components/WeekWin';
import { Battles } from '@/components/Battles';
import { Wordmark } from '@/components/Logo';
import { LoadError } from '@/components/ui';
import { useScoreDrafts } from '@/lib/drafts';

const native = Platform.OS !== 'web';
// a drag across text shouldn't select it: it should swipe
const noSelect = (Platform.OS === 'web' ? { userSelect: 'none' } : {}) as object;
import { useNow } from '@/lib/format';
import { UpdatedAgo } from '@/components/UpdatedAgo';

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
  const d = useScoreDrafts(preds.data);
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});

  // closing or reloading the page with scores not saved: ask first
  useEffect(() => {
    if (Platform.OS !== 'web' || !d.pending || typeof window === 'undefined') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [d.pending]);

  // which round you're on, per competition (switching back keeps your place)
  const [picked, setPicked] = useState<Record<string, number>>({});
  const current = useMemo(() => currentRoundIndex(rounds, now), [rounds]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = useMemo(() => startRoundIndex(rounds, preds.data, now), [rounds, !!preds.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = Math.min(picked[comp] ?? start, Math.max(0, rounds.length - 1));
  const round = rounds[index];
  const started = useMemo(() => (round?.matches ?? []).filter((m) => Date.parse(m.kickoff) <= now).map((m) => m.id), [round, now]);
  const mates = useMatesPicks(started);
  const { profile } = useAuth();
  const derbies = useDerbies();
  const club = useMyClub();
  const bonuses = useMyBonuses(comp, round?.matchday ?? null);
  const setBold = useSetBold(comp);
  const [hintOn, hintDone] = useHint('score');
  const hintMatch = hintOn && !d.pending ? round?.matches.find((m) => isOpen(m, now) && !preds.data?.has(m.id))?.id : undefined;

  // swipe left/right for the next/previous round: the page follows your finger, then slides
  const slide = useRef(new Animated.Value(0)).current;
  const width = useWindowDimensions().width;
  const go = (i: number) => {
    const to = Math.max(0, Math.min(rounds.length - 1, i));
    if (to === index) { Animated.spring(slide, { toValue: 0, useNativeDriver: native }).start(); return; }
    const dir = to > index ? -1 : 1;
    d.setEditing(null);
    Animated.timing(slide, { toValue: dir * width * 0.6, duration: 140, useNativeDriver: native }).start(() => {
      setPicked((p) => ({ ...p, [comp]: to }));
      slide.setValue(-dir * width * 0.35);
      Animated.spring(slide, { toValue: 0, useNativeDriver: native, speed: 18, bounciness: 3 }).start();
    });
  };
  const goRef = useRef(go);
  goRef.current = go;
  const indexRef = useRef(index);
  indexRef.current = index;
  // a tap that ends a swipe (a mouse drag) isn't a tap
  const swipedAt = useRef(0);
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderMove: (_e, g) => { swipedAt.current = Date.now(); slide.setValue(g.dx * 0.45); },
    onPanResponderRelease: (_e, g) => {
      if (g.dx < -60 || g.vx < -0.5) goRef.current(indexRef.current + 1);
      else if (g.dx > 60 || g.vx > 0.5) goRef.current(indexRef.current - 1);
      else Animated.spring(slide, { toValue: 0, useNativeDriver: native }).start();
    },
    onPanResponderTerminate: () => Animated.spring(slide, { toValue: 0, useNativeDriver: native }).start(),
  }), [slide]);

  // save everything you've typed, in one go
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const save = async () => {
    setSaving(true); setSaveError(null); d.setEditing(null);
    const done: number[] = [];
    let kept = 0;
    let failed: Error | null = null;
    for (const p of d.ready) {
      // kept on this device till you're online
      try { if ((await submit.mutateAsync(p)) === QUEUED) kept++; done.push(p.match); } catch (e) { failed = e as Error; }
    }
    d.drop(done);
    setSaving(false);
    if (failed) setSaveError(failed);
    if (done.length) { setToast(kept ? `${kept} saved offline, sending when you're back` : `${done.length} submitted`); setTimeout(() => setToast(null), kept ? 2600 : 1800); }
  };

  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  };
  const keep = useKeepScroll();

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg[1] }}>
      <CompBackdrop comp={comp} />
      <UnlockMoment />
      <Intro />
      <ClubNews />
      <ResultsMoment comp={comp} rounds={rounds} preds={preds.data} teams={teams.data} now={now} />
      <WeekWin />
      <ScrollView
        {...keep}
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingBottom: space(d.pending ? 28 : 16), paddingHorizontal: space(4), gap: space(3), maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#FFFFFF" />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: space(2.5) }}>
          <Wordmark size={15} />
          <CompSwitch value={comp} onChange={(v) => { d.setEditing(null); setComp(v); }} />
        </View>

        <PickYourClub />
        <YourWeekHere matches={matches.data} preds={preds.data} teams={teams.data} />
        {matches.isError ? <LoadError error={matches.error} onRetry={() => matches.refetch()} /> : null}

        {round ? (
          <>
            <RoundPicker rounds={rounds} index={index} onPick={go} accent={theme.accent} current={current} />
            <Animated.View {...swipe.panHandlers} style={[{ gap: space(3), transform: [{ translateX: slide }] }, noSelect]}>
              <Summary round={round} preds={preds.data ?? new Map()} now={now} accent={theme.accent} comp={comp} />
              <SeasonNudge comp={comp} now={now} />
              <TopBinsPromo />
              <BlitzPromo />
              <Battles />
              {byDay(round.matches).map((day) => {
                const fold = foldable(day.matches, round.matches) && !unfolded[day.day];
                if (fold) {
                  const pts = day.matches.reduce((n, m) => n + (pointsFor(m, preds.data?.get(m.id)) ?? 0), 0);
                  return (
                    <Pressable key={day.day} onPress={() => setUnfolded((u) => ({ ...u, [day.day]: true }))} accessibilityRole="button" style={st.folded}>
                      <Text style={st.day}>{day.day.toUpperCase()}</Text>
                      <Text style={st.foldedInfo}>{day.matches.length} played · {pts} pts</Text>
                      <Ionicons name="chevron-down" size={16} color={fg(0.6)} />
                    </Pressable>
                  );
                }
                const refold = foldable(day.matches, round.matches);
                return (
                <View key={day.day} style={{ gap: space(2) }}>
                  {refold ? (
                    <Pressable onPress={() => setUnfolded((u) => ({ ...u, [day.day]: false }))} accessibilityRole="button" accessibilityLabel={`Close ${day.day}'s games`} hitSlop={8} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={st.day}>{day.day.toUpperCase()}</Text>
                      <Ionicons name="chevron-up" size={16} color={fg(0.6)} />
                    </Pressable>
                  ) : day.matches.some((m) => m.status === 'IN_PLAY' || m.status === 'PAUSED') ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={st.day}>{day.day.toUpperCase()}</Text>
                      <UpdatedAgo at={matches.dataUpdatedAt} />
                    </View>
                  ) : <Text style={st.day}>{day.day.toUpperCase()}</Text>}
                  {day.matches.map((m) => (
                    <View key={m.id} style={{ gap: 6 }}>
                    {hintMatch === m.id ? <Hint accent={theme.accent} /> : null}
                    <MatchCard
                      key={m.id}
                      match={m}
                      home={m.home_team_id ? teams.data?.get(m.home_team_id) : undefined}
                      away={m.away_team_id ? teams.data?.get(m.away_team_id) : undefined}
                      prediction={preds.data?.get(m.id)}
                      now={now}
                      stars={comp === 'CL'}
                      accent={theme.accent}
                      draft={d.drafts[m.id]}
                      editing={d.editing?.id === m.id ? d.editing.side ?? 'confirm' : null}
                      onEdit={(side) => { if (side) hintDone(); d.setEditing(side ? { id: m.id, side: side === 'confirm' ? null : side } : null); }}
                      onType={(side, n) => d.type(m.id, side, n)}
                      onConfirm={() => d.confirm(m.id)}
                      onOpen={() => { if (Date.now() - swipedAt.current > 400) router.push(`/match/${m.id}`); }}
                      mates={mates.get(m.id)}
                      extras={
                        <MatchExtras
                          match={m}
                          home={m.home_team_id ? teams.data?.get(m.home_team_id) : undefined}
                          away={m.away_team_id ? teams.data?.get(m.away_team_id) : undefined}
                          prediction={d.drafts[m.id] ? undefined : preds.data?.get(m.id)}
                          now={now}
                          derby={derbies.data?.get(derbyKey(m.home_team_id, m.away_team_id)) ?? null}
                          club={!!club.data?.team_id && (club.data.team_id === m.home_team_id || club.data.team_id === m.away_team_id)}
                          bonus={bonuses.data?.get(m.id)}
                          onBold={(on) => setBold.mutate({ match: m.id, on })}
                          accent={theme.accent}
                          me={profile?.display_name}
                          event={`${comp === 'CL' ? 'Champions League' : 'Premier League'} · ${round.label}`}
                        />
                      }
                    />
                    </View>
                  ))}
                </View>
                );
              })}
              <PointsKey />
            </Animated.View>
          </>
        ) : matches.isLoading || competition.isLoading ? (
          <SkeletonCards />
        ) : (
          <View style={st.empty}>
            <Ionicons name="calendar-outline" size={28} color={fg()} />
            <Text style={st.emptyTitle}>No fixtures yet</Text>
            <Text style={st.emptyBody}>They appear here as soon as they’re announced.</Text>
          </View>
        )}
      </ScrollView>

      {/* the save bar: nothing is sent until you press it */}
      {d.pending || toast ? (
        <View style={st.saveWrap} pointerEvents="box-none">
          <View style={st.saveBar}>
            {d.pending ? (
              <>
                <View style={{ flex: 1 }}>
                  <Text style={st.saveTitle}>{d.ready.length ? `${d.ready.length} confirmed` : 'Tick Confirm on each score'}</Text>
                  <Text style={st.saveSub} numberOfLines={1}>{saveError ? saveError.message : d.unconfirmed ? `${d.unconfirmed} not confirmed yet` : 'Submit before kick-off'}</Text>
                </View>
                <Pressable onPress={d.discard} hitSlop={8} accessibilityRole="button" style={st.discard}>
                  <Text style={st.discardText}>Discard</Text>
                </Pressable>
                <Pressable onPress={save} disabled={!d.ready.length || saving} accessibilityRole="button" style={({ pressed }) => [st.saveBtn, { backgroundColor: theme.accent, opacity: !d.ready.length ? 0.4 : 1 }, pressed && { transform: [{ scale: 0.97 }] }]}>
                  {saving ? <ActivityIndicator color={theme.onAccent} /> : <Text style={[st.saveBtnText, { color: theme.onAccent }]}>{d.ready.length > 1 ? `Submit ${d.ready.length}` : 'Submit'}</Text>}
                </Pressable>
              </>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'center', paddingVertical: 6 }}>
                <Ionicons name="checkmark-circle" size={20} color={theme.accent} />
                <Text style={st.saveTitle}>{toast}</Text>
              </View>
            )}
          </View>
        </View>
      ) : null}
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
          <Ionicons name="chevron-back" size={22} color={fg()} />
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
          <Ionicons name="chevron-forward" size={22} color={fg()} />
        </Pressable>
      </View>
      <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
        {rounds.map((x, i) => {
          const on = i === index;
          return (
            <Pressable key={x.key} onPress={() => onPick(i)} accessibilityLabel={x.label} style={[st.chip, { width: CHIP }, on && { backgroundColor: accent, borderColor: accent }]}>
              <Text style={[st.chipText, on && { color: c.onPrimary }]}>{x.short.replace('MD', '')}</Text>
              {i === current ? <View style={[st.nowDot, { backgroundColor: on ? c.onPrimary : accent }]} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Summary({ round, preds, now, accent, comp }: { round: Round; preds: Map<number, import('@/lib/types').Prediction>; now: number; accent: string; comp: 'PL' | 'CL' }) {
  const s = summarise(round, preds, now);
  const soon = dueSoon(round, preds, now);
  const pct = s.total ? s.predicted / s.total : 0;
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(bar, { toValue: pct, useNativeDriver: false, speed: 10, bounciness: 4 }).start();
  }, [pct, bar]);
  return (
    <View style={st.summary}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Text style={st.sumBig}>{s.open ? `${s.predicted}/${s.total}` : `${s.points} pts`}</Text>
        <Text style={[st.sumLabel, { flex: 1 }]}>{s.open ? 'CALLED' : s.settled === s.total ? 'THIS ROUND' : 'SO FAR'}</Text>
        {s.nextKickoff ? (
          <Text style={st.sumMid}>Kick-off <Text style={{ color: accent }}>in {countdown(s.nextKickoff - now)}</Text></Text>
        ) : (
          <Text style={st.sumMid}>{s.exact} exact · {s.results} right</Text>
        )}
      </View>
      {s.open ? (
        <View style={st.track}>
          <Animated.View style={[st.fill, { backgroundColor: accent, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        </View>
      ) : null}
      {s.liveCalled ? (
        // what the games on now would add if they ended as they stand: never banked until full time
        <View style={st.live} accessibilityLabel={`Live: ${s.livePoints} points if ${s.liveCalled === 1 ? 'it ended' : 'they all ended'} now. Not banked until full time.`}>
          <View style={st.liveDot} />
          <Text style={st.liveText} numberOfLines={1}><Text style={{ color: c.push }}>{s.livePoints ? `+${s.livePoints}` : '0'}</Text> if {s.liveCalled === 1 ? 'it ended' : `all ${s.liveCalled} ended`} now · <Text style={st.liveFaint}>not banked till FT</Text></Text>
        </View>
      ) : null}
      {soon ? (
        <View style={st.soon}>
          <Ionicons name="alarm" size={16} color={fg()} />
          <Text style={st.soonText}>{soon.count === 1 ? '1 game' : `${soon.count} games`} not called · kick-off in {countdown(soon.first - now)}</Text>
        </View>
      ) : null}
      <GroupLine comp={comp} accent={accent} />
    </View>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** "2nd in Sunday League Legends · 3 pts off top", or a nudge to start a group. */
function GroupLine({ comp, accent }: { comp: 'PL' | 'CL'; accent: string }) {
  const g = useMyGroupStanding(comp);
  if (g.state === 'loading') return null;
  const text = g.state === 'none'
    ? <>Play your mates: <Text style={{ color: accent }}>start a group</Text></>
    : <>{g.rank === 1 ? 'Top' : ordinal(g.rank)} of {g.size} in <Text style={st.groupName}>{g.group.name}</Text>{g.rank === 1 ? (g.clear ? ` · ${g.clear} pts clear` : ' · level at the top') : ` · ${g.behind} pts off top`}</>;
  return (
    <Pressable onPress={() => router.push(g.state === 'ok' ? `/group/${g.group.id}` : '/groups')} accessibilityRole="button" style={st.groupLine}>
      <Ionicons name={g.state === 'ok' && g.rank === 1 ? 'trophy' : 'people'} size={14} color={g.state === 'ok' && g.rank === 1 ? c.gold : wash(0.7)} />
      <Text style={st.groupText} numberOfLines={2}>{text}</Text>
      <Ionicons name="chevron-forward" size={14} color={fg(0.5)} />
    </Pressable>
  );
}

/** First visit only: where to tap. */
function Hint({ accent }: { accent: string }) {
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 600, useNativeDriver: native }),
      Animated.timing(bob, { toValue: 0, duration: 600, useNativeDriver: native }),
    ]));
    a.start();
    return () => a.stop();
  }, [bob]);
  return (
    <Animated.View style={[st.hint, { backgroundColor: accent, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] }]}>
      <Text style={st.hintText}>Tap a game, call the score, tick Confirm</Text>
      <Ionicons name="arrow-down" size={14} color={c.onPrimary} />
    </Animated.View>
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
    <Pressable onPress={() => router.push('/season')} style={st.nudge} accessibilityRole="button" accessibilityLabel={`Season predictions: ${made} of ${slots} made, lock in ${countdown(lock - now)}`}>
      <Ionicons name="trophy" size={15} color={c.gold} />
      <Text style={st.nudgeTitle} numberOfLines={2}>Season predictions <Text style={{ color: c.gold }}>{made}/{slots}</Text> · lock in {countdown(lock - now)}</Text>
      <Ionicons name="chevron-forward" size={15} color={fg(0.7)} />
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
  return <>{[0, 1, 2, 3].map((i) => <Animated.View key={i} style={{ height: 132, borderRadius: radius.lg, backgroundColor: wash(0.08), opacity: v }} />)}</>;
}

const st = themed(() => StyleSheet.create({
  day: { fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 1.4, color: fg(0.72), marginTop: space(1) },
  roundHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: shade(0.3), alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: wash(0.14) },
  roundLabel: { fontFamily: font.displayHeavy, fontSize: 22, color: fg(), letterSpacing: 0.5 },
  backToNow: { fontFamily: font.bodySemi, fontSize: 12, textDecorationLine: 'underline' },
  chip: { height: 30, borderRadius: radius.md, borderWidth: 1, borderColor: wash(0.18), backgroundColor: shade(0.25), alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: font.mono, fontSize: 13, color: fg() },
  nowDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2 },
  summary: { backgroundColor: shade(0.32), borderRadius: radius.lg, paddingHorizontal: space(4), paddingVertical: space(3), gap: space(2), borderWidth: 1, borderColor: wash(0.1) },
  sumLabel: { fontFamily: font.mono, fontSize: 11, color: fg(0.6), letterSpacing: 1 },
  sumBig: { fontFamily: font.displayHeavy, fontSize: 22, color: fg() },
  sumMid: { fontFamily: font.bodySemi, fontSize: 13.5, color: fg() },
  groupLine: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: space(2), borderTopWidth: 1, borderTopColor: wash(0.08) },
  groupText: { flex: 1, fontFamily: font.body, fontSize: 13, color: fg(0.8) },
  groupName: { fontFamily: font.bodySemi, color: fg() },
  hint: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  hintText: { fontFamily: font.bodySemi, fontSize: 13, color: c.onPrimary },
  sumNote: { fontFamily: font.body, fontSize: 13, color: fg(0.75) },
  track: { height: 6, borderRadius: 3, backgroundColor: wash(0.12), overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space(3), paddingVertical: 10, borderRadius: radius.pill, backgroundColor: 'rgba(245,196,81,0.1)', borderWidth: 1, borderColor: 'rgba(245,196,81,0.3)' },
  nudgeTitle: { flex: 1, fontFamily: font.bodySemi, fontSize: 13.5, color: fg() },
  folded: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: space(3), borderRadius: radius.md, backgroundColor: shade(0.22) },
  foldedInfo: { flex: 1, textAlign: 'right', fontFamily: font.body, fontSize: 12.5, color: fg(0.6) },
  live: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: c.push, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.push },
  liveText: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, color: fg() },
  liveFaint: { fontFamily: font.body, color: fg(0.6) },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.pushFill, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 7 },
  soonText: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, color: fg() },
  nudgeBody: { fontFamily: font.body, fontSize: 13, color: fg(0.75) },
  saveWrap: { position: 'absolute', left: 0, right: 0, bottom: space(3), alignItems: 'center', paddingHorizontal: space(3) },
  saveBar: { width: '100%', maxWidth: 608, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingLeft: 16, borderRadius: radius.lg, backgroundColor: shade(0.96), borderWidth: 1, borderColor: wash(0.14), shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  saveTitle: { fontFamily: font.bodySemi, fontSize: 15, color: fg() },
  saveSub: { fontFamily: font.body, fontSize: 12, color: fg(0.6) },
  discard: { paddingHorizontal: 8, paddingVertical: 10 },
  discardText: { fontFamily: font.bodySemi, fontSize: 14, color: fg(0.7) },
  saveBtn: { minWidth: 84, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  saveBtnText: { fontFamily: font.displayHeavy, fontSize: 16, letterSpacing: 0.4 },
  empty: { alignItems: 'center', gap: 8, padding: space(8), borderRadius: radius.lg, backgroundColor: shade(0.25) },
  emptyTitle: { fontFamily: font.displayHeavy, fontSize: 20, color: fg() },
  emptyBody: { fontFamily: font.body, fontSize: 14, color: fg(0.75), textAlign: 'center' },
}));
