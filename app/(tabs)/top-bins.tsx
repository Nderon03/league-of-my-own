/**
 * TOP BINS — the daily football quiz. Ten shots: three easy, four medium, three hard, Premier
 * League and Champions League. Each one is on a 15-second clock (kept by the server, so a reload
 * doesn't buy time). Get it right and the ball flies into the top corner and the net ripples;
 * get it wrong and it cracks off the bar. Quick answers and a run of right ones score more.
 * The background follows the question: purple for the Premier League, stars for Europe.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeButton } from '@/components/HomeButton';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { COMP_THEME, c, font, radius, space, themed, fg, shade, wash } from '@/theme/tokens';
import { bar, kick, net, tick, whistle } from '@/lib/sound';
import { useKeepScroll } from '@/lib/keepScroll';
import { CompBackdrop } from '@/components/Stadium';
import { GoalShot, type ShotOutcome } from '@/components/Goal';
import { useReducedMotion } from '@/components/CardFx';
import { Disclaimer, ErrorText, LoadError } from '@/components/ui';
import { peek } from '@/components/CardPeek';
import { useMyGroups } from '@/lib/data';
import { useAuth } from '@/providers/AuthProvider';
import { DIFF_POINTS, shareText, useTBAnswer, useTBBoard, useTBKickoff, useTBMe, useTBToday, type Answer, type Shot, type Today } from '@/lib/topbins';

const native = Platform.OS !== 'web';
const DIFF_COLOR = { easy: c.good, medium: c.caution, hard: c.push } as const;
const LETTERS = ['A', 'B', 'C', 'D'];

/** The question on the clock: what it is, and when its clock runs out on this device's clock. */
interface Live { slot: number; difficulty: Shot['difficulty']; category: string; comp: 'PL' | 'CL'; prompt: string; options: string[]; deadline: number }
/** A shot that's just been taken: the answer, and whether the ball has finished flying. */
/** The ball lands: the net or the bar, and the final whistle after the last shot. */
function landedSound(x: Taken, last: boolean) {
  if (x.result.correct) net(x.result.run); else bar();
  if (last) setTimeout(whistle, 700);
}

interface Taken { live: Live; choice: number | null; result: Answer; landed: boolean }

export default function TopBins() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const today = useTBToday();
  const kickoff = useTBKickoff();
  const answer = useTBAnswer();
  const [live, setLive] = useState<Live | null>(null);
  const [taken, setTaken] = useState<Taken | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [shot, setShot] = useState(0);
  const [outcome, setOutcome] = useState<ShotOutcome>('in');
  const [width, setWidth] = useState(0);
  // while a shot is on: the space left for the goal once the question has taken what it needs
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const t = today.data;
  // the page never scrolls itself: it stays wherever you put it
  const keep = useKeepScroll();

  // Came back to a question that's still on the clock: carry on where you were.
  useEffect(() => {
    if (!t || live || taken) return;
    const s = t.shots.find((x) => x.state === 'live');
    if (s?.prompt && s.options && s.ends_at) {
      setLive({ slot: s.slot, difficulty: s.difficulty, category: s.category, comp: s.comp, prompt: s.prompt, options: s.options, deadline: Date.now() + (Date.parse(s.ends_at) - Date.parse(t.now)) });
    }
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = t?.shots.find((x) => x.state === 'todo' || x.state === 'live');
  const current = taken?.live ?? live;
  const comp = current?.comp ?? (viewing ? t?.shots.find((x) => x.slot === viewing)?.comp : next?.comp) ?? 'PL';
  const theme = COMP_THEME[comp];
  const inPlay = !!live || !!taken;

  async function take(s: Shot) {
    tick();
    setViewing(null);
    const k = await kickoff.mutateAsync(s.slot).catch(() => null);
    if (!k) return;
    setLive({ slot: k.slot, difficulty: k.difficulty, category: k.category, comp: k.comp, prompt: k.prompt, options: k.options, deadline: Date.now() + (Date.parse(k.ends_at) - Date.parse(k.now)) });
  }

  async function shoot(choice: number | null) {
    if (!live || answer.isPending) return;
    const l = live;
    const r = await answer.mutateAsync({ slot: l.slot, choice }).catch(() => null);
    if (!r) { setLive(null); today.refetch(); return; }
    setOutcome(r.correct ? 'in' : 'bar');
    setTaken({ live: l, choice, result: r, landed: false });
    setLive(null);
    setShot((n) => n + 1);
  }

  async function nextShot() {
    setTaken(null);
    setShot(0);
    await today.refetch();
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg[1] }}>
      <CompBackdrop comp={comp} />
      <ScrollView
        {...keep}
        aria-hidden={inPlay}
        importantForAccessibility={inPlay ? 'no-hide-descendants' : 'auto'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingBottom: space(16), paddingHorizontal: space(4), gap: space(4), maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await qc.invalidateQueries({ queryKey: ['tb-today'] }); await qc.invalidateQueries({ queryKey: ['tb-board'] }); setRefreshing(false); }} tintColor="#FFFFFF" />}
      >
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><HomeButton /><Text style={st.kicker}>DAILY QUIZ{t ? ` · ${t.players} PLAYING TODAY` : ''}</Text></View>
          <Text style={st.title} accessibilityRole="header">TOP <Text style={{ color: c.primary }}>BINS</Text></Text>
          {inPlay ? null : <Text style={st.sub}>Ten shots, 15 seconds each. Right answer: top bins. Wrong: off the bar. Be quick and keep a run going for more.</Text>}
        </View>

        {today.isError ? <LoadError error={today.error} onRetry={() => today.refetch()} /> : null}
        {t ? <ShotStrip shots={t.shots} current={current?.slot ?? viewing ?? next?.slot} onPick={(n) => { if (!live && !taken) setViewing(t.shots.find((x) => x.slot === n)?.state === 'done' ? (viewing === n ? null : n) : null); }} /> : <View style={{ height: 56 }} />}

        <View onLayout={(e) => { setWidth(Math.min(460, e.nativeEvent.layout.width)); }} style={{ alignItems: 'center' }}>
          {width && !inPlay ? <GoalShot width={width} shot={0} outcome={outcome} accent={theme.accent} /> : null}
        </View>

        {!t ? (
          today.isLoading ? <View style={[st.card, { height: 160 }]} /> : null
        ) : inPlay ? null : viewing ? (
          <Replay shot={t.shots.find((x) => x.slot === viewing)!} onClose={() => setViewing(null)} />
        ) : next ? (
          <Ready shot={next} busy={kickoff.isPending} onTake={() => take(next)} />
        ) : t.shots.length ? (
          <FullTime today={t} />
        ) : (
          <View style={st.card}><Text style={st.body}>Today’s TOP BINS is still being set up. Pull down to refresh in a minute.</Text></View>
        )}
        {inPlay ? null : <ErrorText error={kickoff.error ?? answer.error} />}

        <MyRecord />
        <Board />
        <Disclaimer />
      </ScrollView>

      {/* a shot in play: one screen, no scrolling. The goal takes whatever height the question leaves. */}
      {inPlay && current ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg[1] }]}>
          <CompBackdrop comp={comp} />
          <View style={{ flex: 1, paddingTop: insets.top + space(2), paddingBottom: space(3), paddingHorizontal: space(4), gap: space(2), maxWidth: 640, width: '100%', alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <HomeButton />
              <Text style={st.kicker}>TOP BINS · SHOT {current.slot}/{t?.shots.length || 10}</Text>
            </View>
            <View onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, minHeight: 70, alignItems: 'center', justifyContent: 'center' }}>
              {stage.w ? (
                <GoalShot
                  width={Math.round(Math.min(stage.w * 0.72, 460, stage.h / 0.7))}
                  shot={shot} outcome={outcome} accent={theme.accent}
                  onArrive={() => { if (taken && !taken.landed) landedSound(taken, !t?.shots.some((s) => s.state === 'todo' && s.slot !== taken.live.slot)); }}
                  onDone={() => setTaken((x) => (x ? { ...x, landed: true } : x))}
                />
              ) : null}
              {taken?.landed ? <Verdict result={taken.result} /> : null}
            </View>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: space(2) }} keyboardShouldPersistTaps="handled">
              {taken ? (
                <Reveal taken={taken} last={!t?.shots.some((x) => x.state === 'todo' && x.slot !== taken.live.slot)} onNext={nextShot} />
              ) : live ? (
                <Question live={live} busy={answer.isPending} onShoot={shoot} />
              ) : null}
              <ErrorText error={answer.error} />
            </ScrollView>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The day's ten shots in a row, coloured as you go: green in the top bins, red off the bar. */
function ShotStrip({ shots, current, onPick }: { shots: Shot[]; current?: number; onPick: (slot: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {shots.map((s) => {
        const on = s.slot === current;
        const done = s.state === 'done';
        const bg = done ? (s.correct ? c.primary : 'rgba(255,107,107,0.85)') : wash(0.08);
        return (
          <Pressable key={s.slot} onPress={() => onPick(s.slot)} disabled={!done} accessibilityRole="button" accessibilityLabel={`Shot ${s.slot}${done ? (s.correct ? `, scored, ${s.points} points` : ', missed') : ''}`} style={{ alignItems: 'center', gap: 4, flex: 1, minWidth: 0 }}>
            <View style={[st.dot, { backgroundColor: bg, borderColor: on ? fg() : done ? 'transparent' : DIFF_COLOR[s.difficulty] + '66', borderWidth: on ? 2.5 : 1.5 }]}>
              {done ? <Ionicons name={s.correct ? 'football' : 'close'} size={15} color={s.correct ? c.onPrimary : '#FFFFFF'} /> : <Text style={st.dotText}>{s.slot}</Text>}
            </View>
            <Text style={[st.dotPts, { color: done && s.correct ? c.text : c.faint }]} numberOfLines={1}>{done ? (s.correct ? s.points : '–') : s.difficulty[0].toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chips({ shot, inPlay }: { shot: { slot: number; difficulty: Shot['difficulty']; category: string; comp: 'PL' | 'CL' }; inPlay?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {/* in play the header already says which shot it is */}
      {inPlay ? null : <View style={[st.chip, { backgroundColor: '#FFFFFF' }]}><Text style={[st.chipText, { color: '#12061A' }]}>SHOT {shot.slot}/10</Text></View>}
      <View style={[st.chip, { borderColor: DIFF_COLOR[shot.difficulty] }]}><Text style={[st.chipText, { color: DIFF_COLOR[shot.difficulty] }]}>{shot.difficulty.toUpperCase()} · {DIFF_POINTS[shot.difficulty]}</Text></View>
      <View style={st.chip}><Text style={st.chipText}>{shot.comp === 'PL' ? 'PREMIER LEAGUE' : 'CHAMPIONS LEAGUE'}</Text></View>
      <View style={st.chip}><Text style={st.chipText}>{shot.category.toUpperCase()}</Text></View>
    </View>
  );
}

/** Ball on the spot: what's coming, and the button that starts the clock. */
function Ready({ shot, busy, onTake }: { shot: Shot; busy: boolean; onTake: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    a.start();
    return () => a.stop();
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={[st.card, { gap: space(3) }]}>
      <Chips shot={shot} />
      <Text style={st.body}>The clock starts when you shoot: 15 seconds to pick the right answer from four.</Text>
      <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }] }}>
        <Pressable onPress={onTake} disabled={busy} accessibilityRole="button" accessibilityLabel={`Take shot ${shot.slot}`} style={({ pressed }) => [st.shoot, { opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
          <Ionicons name="football" size={22} color={c.onPrimary} />
          <Text style={st.shootText}>{busy ? 'PLACING THE BALL…' : 'TAKE THE SHOT'}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** On the clock: the question, four answers and a draining bar. */
function Question({ live, busy, onShoot }: { live: Live; busy: boolean; onShoot: (choice: number | null) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(Math.max(0, live.deadline - Date.now()));
  const bar = useRef(new Animated.Value(left / 15_000)).current;
  const fired = useRef(false);
  useEffect(() => {
    const ms = Math.max(0, live.deadline - Date.now());
    bar.setValue(ms / 15_000);
    Animated.timing(bar, { toValue: 0, duration: ms, easing: Easing.linear, useNativeDriver: native }).start();
    const id = setInterval(() => {
      const l = Math.max(0, live.deadline - Date.now());
      setLeft(l);
      if (l <= 0 && !fired.current) { fired.current = true; onShoot(null); }
    }, 100);
    return () => clearInterval(id);
  }, [live.slot]); // eslint-disable-line react-hooks/exhaustive-deps
  const secs = Math.ceil(left / 1000);
  const hot = secs <= 5;
  return (
    <View style={[st.card, st.playCard]}>
      <Chips shot={live} inPlay />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
        <View style={st.track}>
          <Animated.View style={[st.fill, { backgroundColor: hot ? c.push : c.primary, transform: [{ scaleX: bar }] }]} />
        </View>
        <Text style={[st.secs, { color: hot ? c.push : c.text }]} accessibilityLiveRegion="polite" accessibilityLabel={`${secs} seconds left`}>{secs}</Text>
      </View>
      <Text style={st.prompt}>{live.prompt}</Text>
      <View style={{ gap: 6 }}>
        {live.options.map((o, i) => (
          <Pressable
            key={i}
            disabled={busy || picked !== null}
            onPress={() => { kick(); setPicked(i); fired.current = true; onShoot(i); }}
            accessibilityRole="button"
            accessibilityLabel={`${LETTERS[i]}: ${o}`}
            style={({ pressed }) => [st.option, st.optionPlay, { borderColor: picked === i ? fg() : wash(0.14), backgroundColor: pressed || picked === i ? wash(0.14) : shade(0.28), opacity: picked !== null && picked !== i ? 0.5 : 1 }]}
          >
            <View style={st.letter}><Text style={st.letterText}>{LETTERS[i]}</Text></View>
            <Text style={st.optionText}>{o}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** The big word over the goal once the ball lands. */
function Verdict({ result }: { result: Answer }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const word = result.correct ? 'TOP BINS!' : result.late ? 'OUT OF TIME' : 'OFF THE BAR';
  const col = result.correct ? c.primary : c.bad;
  return (
    <Animated.View pointerEvents="none" style={[st.verdict, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: '-4deg' }] }]}>
      <Text style={[st.verdictText, { color: col, textShadowColor: result.correct ? c.push : '#000000' }]}>{word}</Text>
      {result.correct ? <Text style={st.verdictPts}>+{result.points}</Text> : null}
    </Animated.View>
  );
}

function Options({ options, answer, choice }: { options: string[]; answer: number; choice: number | null }) {
  return (
    <View style={{ gap: 6 }}>
      {options.map((o, i) => {
        const right = i === answer;
        const wrong = i === choice && !right;
        // only the right answer, and yours if it wasn't: the rest would push Next off the screen
        if (!right && !wrong) return null;
        return (
          <View key={i} style={[st.option, st.optionPlay, { borderColor: right ? c.primary : wrong ? c.bad : wash(0.08), backgroundColor: right ? 'rgba(0,255,133,0.16)' : wrong ? 'rgba(255,107,107,0.16)' : shade(0.2), opacity: right || wrong ? 1 : 0.55 }]}>
            <View style={[st.letter, right && { backgroundColor: c.primary }, wrong && { backgroundColor: c.bad }]}>
              {right ? <Ionicons name="checkmark" size={15} color={c.onPrimary} /> : wrong ? <Ionicons name="close" size={15} color="#FFFFFF" /> : <Text style={st.letterText}>{LETTERS[i]}</Text>}
            </View>
            <Text style={st.optionText}>{o}{i === choice ? '  · you' : ''}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** After the shot: the right answer, the points (and why), and a fact to take away. */
function Reveal({ taken, last, onNext }: { taken: Taken; last: boolean; onNext: () => void }) {
  const { live, result, choice } = taken;
  const speed = result.correct ? Math.max(0, result.points - DIFF_POINTS[live.difficulty] - Math.min(100, 20 * (result.run - 1))) : 0;
  return (
    <View style={[st.card, st.playCard, { opacity: taken.landed ? 1 : 0.35 }]}>
      <Text style={st.promptSmall} numberOfLines={3}>{live.prompt}</Text>
      <Options options={live.options} answer={result.answer} choice={choice} />
      {result.correct ? (
        <View style={st.sum}>
          <Line label="This shot" value={result.points} big />
          <Text style={st.small}>{live.difficulty === 'easy' ? 'Easy' : live.difficulty === 'medium' ? 'Medium' : 'Hard'} +{DIFF_POINTS[live.difficulty]} · speed ({result.secs}s) +{speed}{result.run > 1 ? ` · ${result.run} in a row +${Math.min(100, 20 * (result.run - 1))}` : ''}</Text>
        </View>
      ) : (
        <Text style={st.body}>{result.late ? 'The clock ran out.' : 'Not this time.'} Your run starts again on the next one.</Text>
      )}
      {result.fact ? (
        <View style={st.fact}>
          <Ionicons name="bulb-outline" size={16} color={c.gold} />
          <Text style={[st.body, { flex: 1, color: c.text }]}>{result.fact}</Text>
        </View>
      ) : null}
      {result.share !== null ? <Text style={st.small}>{Math.round(result.share * 100)}% of players got this one so far.</Text> : null}
      <Pressable onPress={onNext} disabled={!taken.landed} accessibilityRole="button" style={({ pressed }) => [st.shoot, { paddingVertical: space(3), transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Text style={st.shootText}>{last ? 'FULL TIME' : 'NEXT SHOT'}</Text>
        <Ionicons name="arrow-forward" size={20} color={c.onPrimary} />
      </Pressable>
    </View>
  );
}

function Line({ label, value, hot, big }: { label: string; value: number; hot?: boolean; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text style={[st.small, { color: hot ? c.push : big ? c.text : c.muted, fontFamily: big ? font.bodySemi : font.body, fontSize: big ? 15 : 13.5 }]}>{label}</Text>
      <Text style={{ fontFamily: font.mono, fontSize: big ? 22 : 14, color: hot ? c.push : big ? c.primary : c.text }}>+{value}</Text>
    </View>
  );
}

/** Looking back at a shot you've taken today. */
function Replay({ shot, onClose }: { shot: Shot; onClose: () => void }) {
  return (
    <View style={[st.card, { gap: space(3) }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space(2) }}>
        <View style={{ flex: 1 }}><Chips shot={shot} /></View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={22} color={c.text} /></Pressable>
      </View>
      {shot.prompt ? <Text style={st.promptSmall}>{shot.prompt}</Text> : null}
      {shot.options && shot.answer !== null ? <Options options={shot.options} answer={shot.answer} choice={shot.choice} /> : null}
      <Text style={{ fontFamily: font.mono, fontSize: 18, color: shot.correct ? c.primary : c.faint }}>{shot.correct ? `+${shot.points}` : '0 PTS'}</Text>
      {shot.fact ? <View style={st.fact}><Ionicons name="bulb-outline" size={16} color={c.gold} /><Text style={[st.body, { flex: 1, color: c.text }]}>{shot.fact}</Text></View> : null}
    </View>
  );
}

/** All ten taken: the score, the share and the record. */
function FullTime({ today }: { today: Today }) {
  const total = today.shots.reduce((n, x) => n + (x.points ?? 0), 0);
  const right = today.shots.filter((x) => x.correct).length;
  const me = useTBMe();
  const text = shareText(today.day, today.shots, total);
  const count = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = count.addListener(({ value }) => setShown(Math.round(value)));
    Animated.timing(count, { toValue: total, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => count.removeListener(id);
  }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  async function share() {
    if (Platform.OS === 'web') {
      const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
      if (nav.share) await nav.share({ text }).catch(() => {});
      else await nav.clipboard?.writeText(text);
      return;
    }
    await Share.share({ message: text });
  }
  const verdict = right === 10 ? 'PERFECT TEN' : right >= 8 ? 'WORLD CLASS' : right >= 6 ? 'SOLID SHIFT' : right >= 4 ? 'MIXED BAG' : 'ONE TO FORGET';
  return (
    <View style={[st.card, { gap: space(3), borderColor: right === 10 ? c.gold : wash(0.12) }]}>
      <Text style={st.kicker}>FULL TIME · {verdict}</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={{ fontFamily: font.mono, fontSize: 48, color: c.text, lineHeight: 52 }}>{shown}</Text>
          <Text style={st.small}>POINTS TODAY</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: font.mono, fontSize: 30, color: c.primary }}>{right}/10</Text>
          <Text style={st.small}>IN THE TOP BINS</Text>
        </View>
      </View>
      <Text style={{ fontSize: 22, letterSpacing: 3 }}>{today.shots.map((s) => (s.correct ? '⚽' : '❌')).join('')}</Text>
      {me.data?.streak ? <Text style={[st.body, { color: c.gold }]}>{me.data.streak}-day streak. Same time tomorrow?</Text> : null}
      <Text style={st.small}>New shots at midnight, UK time.</Text>
      <Pressable onPress={share} accessibilityRole="button" style={({ pressed }) => [st.ghost, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name="share-outline" size={18} color={c.text} />
        <Text style={st.ghostText}>Share my score</Text>
      </Pressable>
    </View>
  );
}

function MyRecord() {
  const me = useTBMe();
  const m = me.data;
  if (!m || !m.days) return null;
  const cells: [string, string | number][] = [['Streak', m.streak ? `${m.streak}d` : '–'], ['Best day', m.best], ['Perfect', m.perfect], ['All time', m.points]];
  return (
    <View style={[st.card, { flexDirection: 'row', paddingVertical: space(3) }]}>
      {cells.map(([k, v], i) => (
        <View key={k} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: wash(0.1) }}>
          <Text style={{ fontFamily: font.mono, fontSize: 17, color: c.text }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
          <Text style={st.small}>{k.toUpperCase()}</Text>
        </View>
      ))}
    </View>
  );
}

/** Today's and this week's tables: everyone, or one of your groups. */
function Board() {
  const { userId } = useAuth();
  const groups = useMyGroups();
  const [group, setGroup] = useState<string | null>(null);
  const [days, setDays] = useState<1 | 7>(1);
  const board = useTBBoard(group, days);
  const rows = board.data ?? [];
  return (
    <View style={{ gap: space(3) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={st.h2}>THE TABLE</Text>
        <View style={st.seg}>
          {([1, 7] as const).map((d) => (
            <Pressable key={d} onPress={() => setDays(d)} hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }} accessibilityRole="button" accessibilityState={{ selected: days === d }} style={[st.segBtn, days === d && { backgroundColor: '#FFFFFF' }]}>
              <Text style={[st.chipText, { color: days === d ? '#12061A' : c.muted }]}>{d === 1 ? 'TODAY' : '7 DAYS'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {(groups.data?.length ?? 0) > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {[{ id: null as string | null, name: 'Everyone' }, ...groups.data!.map((g) => ({ id: g.id as string | null, name: g.name }))].map((g) => (
            <Pressable key={g.id ?? 'all'} onPress={() => setGroup(g.id)} style={[st.chip, { paddingVertical: 6, paddingHorizontal: 12 }, group === g.id && { backgroundColor: c.primary, borderColor: c.primary }]}>
              <Text style={[st.chipText, group === g.id && { color: c.onPrimary }]}>{g.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={[st.card, { padding: 0, overflow: 'hidden' }]}>
        {rows.length ? rows.slice(0, 25).map((r, i) => {
          const mine = r.user_id === userId;
          return (
            <Pressable key={r.user_id} onPress={() => peek(r.user_id)} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${r.display_name}, ${r.points} points`} style={[st.row, i > 0 && { borderTopWidth: 1, borderTopColor: wash(0.06) }, mine && { backgroundColor: 'rgba(0,255,133,0.1)' }]}>
              <Text style={[st.pos, i === 0 && { color: c.gold }]}>{i + 1}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.name} numberOfLines={1}>{r.display_name}{mine ? ' · you' : ''}</Text>
                <Text style={st.small} numberOfLines={1}>{r.correct} in the top bins{days === 7 ? ` · ${r.played} day${r.played === 1 ? '' : 's'}` : ''}</Text>
              </View>
              <Text style={st.pts}>{r.points}</Text>
            </Pressable>
          );
        }) : (
          <Text style={[st.body, { padding: space(4) }]}>{board.isLoading ? 'Loading the table…' : 'Nobody’s on the board yet. Be the first.'}</Text>
        )}
      </View>
    </View>
  );
}

const st = themed(() => StyleSheet.create({
  kicker: { fontFamily: font.mono, fontSize: 11.5, letterSpacing: 1.5, color: fg(0.7) },
  title: { fontFamily: font.displayHeavy, fontSize: 46, lineHeight: 50, color: fg(), letterSpacing: -0.5 },
  sub: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: fg(0.78) },
  h2: { fontFamily: font.displayHeavy, fontSize: 20, color: fg() },
  card: { backgroundColor: shade(0.72), borderRadius: radius.xl, borderWidth: 1, borderColor: wash(0.12), padding: space(4) },
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: c.muted },
  small: { fontFamily: font.monoRegular, fontSize: 11, color: c.faint, letterSpacing: 0.5 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontFamily: font.mono, fontSize: 11, color: fg(0.75) },
  dotPts: { fontFamily: font.mono, fontSize: 11 },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: wash(0.2), paddingHorizontal: 9, paddingVertical: 3 },
  chipText: { fontFamily: font.mono, fontSize: 11, color: c.text, letterSpacing: 0.5 },
  shoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), backgroundColor: c.primary, borderRadius: radius.pill, paddingVertical: space(4) },
  shootText: { fontFamily: font.displayHeavy, fontSize: 18, color: c.onPrimary, letterSpacing: 1 },
  ghost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), borderRadius: radius.pill, borderWidth: 1, borderColor: wash(0.25), paddingVertical: space(3) },
  ghostText: { fontFamily: font.bodySemi, fontSize: 15, color: c.text },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: wash(0.1), overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%', borderRadius: 5, transformOrigin: 'left' },
  secs: { fontFamily: font.mono, fontSize: 22, width: 32, textAlign: 'right' },
  prompt: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25, color: fg() },
  playCard: { gap: space(2.5), padding: space(3.5) },
  optionPlay: { minHeight: 46, paddingVertical: space(2.5) },
  promptSmall: { fontFamily: font.bodySemi, fontSize: 16.5, lineHeight: 22, color: fg() },
  option: { flexDirection: 'row', alignItems: 'center', gap: space(3), borderWidth: 1.5, borderRadius: radius.lg, paddingHorizontal: space(3), paddingVertical: space(3), minHeight: 52 },
  letter: { width: 26, height: 26, borderRadius: 13, backgroundColor: wash(0.14), alignItems: 'center', justifyContent: 'center' },
  letterText: { fontFamily: font.mono, fontSize: 12, color: fg() },
  optionText: { flex: 1, fontFamily: font.bodySemi, fontSize: 16, color: fg() },
  verdict: { position: 'absolute', top: '18%', alignItems: 'center' },
  verdictText: { fontFamily: font.displayHeavy, fontSize: 44, letterSpacing: 1, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  verdictPts: { fontFamily: font.mono, fontSize: 24, color: fg(), marginTop: -4 },
  sum: { gap: 6, backgroundColor: wash(0.05), borderRadius: radius.lg, padding: space(3) },
  rule: { height: 1, backgroundColor: wash(0.1), marginVertical: 2 },
  fact: { flexDirection: 'row', gap: space(2), alignItems: 'flex-start', backgroundColor: 'rgba(245,196,81,0.08)', borderRadius: radius.lg, padding: space(3) },
  seg: { flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, borderColor: wash(0.2), padding: 2 },
  segBtn: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, minHeight: 28, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(4), paddingVertical: space(3) },
  pos: { fontFamily: font.mono, fontSize: 14, color: c.muted, width: 22 },
  name: { fontFamily: font.bodySemi, fontSize: 15, color: c.text },
  pts: { fontFamily: font.mono, fontSize: 17, color: c.text },
}));
