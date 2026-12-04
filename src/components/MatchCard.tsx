/**
 * A match card: split down the middle, the home club's colour on the left and the away club's on
 * the right, meeting at a slanted seam. Before kick-off you set the score with big +/− buttons (it
 * saves itself); once it's kicked off it locks; at full time the real score lands and your points
 * pop in (+5 exact in pink, +3 result in green).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { c, font, radius } from '@/theme/tokens';
import type { Match, Prediction, Team } from '@/lib/types';
import { pointsFor, stateOf } from '@/lib/matchday';

const native = Platform.OS !== 'web';
const tap = () => { if (native) Haptics.selectionAsync().catch(() => {}); };

/** a readable colour on top of a background */
/**
 * Long names get smaller so no word ever breaks across lines ("BOURNEMOUTH", "MÖNCHENGLADBACH"):
 * the longest word has to fit the width the side has (heavy capitals are about 0.68em wide).
 */
export function nameSize(name: string, width: number) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const fontSize = Math.max(8, Math.min(16, Math.floor((width / (longest * 0.7)) * 2) / 2));
  return { fontSize, lineHeight: Math.round(fontSize * 1.2) };
}

export function inkOn(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.62 ? '#120818' : '#FFFFFF';
}
const lum = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** if the two clubs' colours are too alike, the away side wears its second colour */
export function sideColours(home: Team | undefined, away: Team | undefined): [string, string] {
  const h = home?.primary_color ?? '#4A2A5E';
  let a = away?.primary_color ?? '#2A3A6E';
  if (Math.abs(lum(h) - lum(a)) < 0.08 && h.toLowerCase().slice(1, 3) === a.toLowerCase().slice(1, 3)) a = away?.secondary_color ?? a;
  return [h, a];
}

const kickoffTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export interface MatchCardProps {
  match: Match;
  home?: Team;
  away?: Team;
  prediction?: Prediction;
  now: number;
  onPredict: (home: number, away: number) => void;
  onOpen?: () => void;
  /** a "bonus" glow for the Champions League */
  stars?: boolean;
}

export function MatchCard({ match, home, away, prediction, now, onPredict, onOpen, stars }: MatchCardProps) {
  const state = stateOf(match, now);
  const [hc, ac] = sideColours(home, away);
  const [draft, setDraft] = useState<{ h: number; a: number } | null>(prediction ? { h: prediction.home, a: prediction.away } : null);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedTick = useRef(new Animated.Value(0)).current;

  // the server's copy wins once it arrives (unless you're mid-edit)
  useEffect(() => {
    if (!timer.current && prediction) setDraft({ h: prediction.home, a: prediction.away });
  }, [prediction?.home, prediction?.away]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const change = (side: 'h' | 'a', delta: number) => {
    if (state !== 'open') return;
    tap();
    const cur = draft ?? { h: 0, a: 0 };
    // the first tap on an empty card sets 0–0 and then applies the change
    const next = { ...cur, [side]: Math.max(0, Math.min(20, cur[side] + (draft ? delta : Math.max(0, delta)))) };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      onPredict(next.h, next.a);
      setSaved(true);
      savedTick.setValue(0);
      Animated.sequence([
        Animated.spring(savedTick, { toValue: 1, useNativeDriver: native, speed: 20, bounciness: 12 }),
        Animated.delay(1100),
        Animated.timing(savedTick, { toValue: 0, duration: 300, useNativeDriver: native }),
      ]).start(() => setSaved(false));
    }, 550);
  };

  const pts = pointsFor(match, prediction);
  const shown = state === 'open' ? draft : prediction ? { h: prediction.home, a: prediction.away } : null;

  return (
    <Pressable
      onPress={state === 'open' ? undefined : onOpen}
      disabled={state === 'open' || !onOpen}
      accessibilityLabel={`${home?.short_name ?? 'TBC'} against ${away?.short_name ?? 'TBC'}`}
      style={({ pressed }) => [st.card, pressed && { transform: [{ scale: 0.99 }] }, stars && st.cardStars]}
    >
      <SplitBackground home={hc} away={ac} />
      <View style={st.inner}>
        {/* the top line: time or state */}
        <View style={st.topRow}>
          <StateTag state={state} match={match} />
          {saved ? (
            <Animated.View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: savedTick, transform: [{ scale: savedTick.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
              <Ionicons name="checkmark-circle" size={14} color={c.primary} />
              <Text style={st.savedText}>SAVED</Text>
            </Animated.View>
          ) : pts !== null ? <PointsBadge points={pts} /> : onOpen && state !== 'open' ? <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.7)" /> : null}
        </View>

        <View style={st.body}>
          <TeamSide team={home} colour={hc} align="left" />
          <View style={st.centre}>
            {state === 'final' ? (
              <View style={{ alignItems: 'center' }}>
                <Text style={st.result}>{match.home_goals}<Text style={st.dash}> – </Text>{match.away_goals}</Text>
                <Text style={st.yours}>{prediction ? `You: ${prediction.home}–${prediction.away}` : 'No prediction'}</Text>
              </View>
            ) : (
              <View style={st.scoreRow}>
                <Stepper value={shown?.h ?? null} enabled={state === 'open'} onChange={(d) => change('h', d)} label={`${home?.short_name ?? 'Home'} goals`} />
                <Text style={st.colon}>:</Text>
                <Stepper value={shown?.a ?? null} enabled={state === 'open'} onChange={(d) => change('a', d)} label={`${away?.short_name ?? 'Away'} goals`} />
              </View>
            )}
          </View>
          <TeamSide team={away} colour={ac} align="right" />
        </View>
      </View>
    </Pressable>
  );
}

/** Two colours meeting at a slanted seam, darkened at the bottom so text reads. */
function SplitBackground({ home, away }: { home: string; away: string }) {
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const id = useRef(`s${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => { setW(e.nativeEvent.layout.width); setH(e.nativeEvent.layout.height); }}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`${id}sh`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.1} />
              <Stop offset="0.45" stopColor="#000000" stopOpacity={0.05} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0.45} />
            </LinearGradient>
            <LinearGradient id={`${id}mid`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#000000" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#000000" stopOpacity={0.42} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={h} fill={away} />
          <Polygon points={`0,0 ${w * 0.56},0 ${w * 0.44},${h} 0,${h}`} fill={home} />
          {/* the seam */}
          <Polygon points={`${w * 0.555},0 ${w * 0.565},0 ${w * 0.445},${h} ${w * 0.435},${h}`} fill="#FFFFFF" opacity={0.55} />
          {/* a darker band behind the score so it reads on any colours */}
          <Rect x={w * 0.25} y={0} width={w * 0.5} height={h} fill={`url(#${id}mid)`} />
          <Rect x={0} y={0} width={w} height={h} fill={`url(#${id}sh)`} />
        </Svg>
      ) : null}
    </View>
  );
}

function TeamSide({ team, colour, align }: { team?: Team; colour: string; align: 'left' | 'right' }) {
  const ink = inkOn(colour);
  const second = team?.secondary_color ?? '#FFFFFF';
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[st.side, { alignItems: align === 'left' ? 'flex-start' : 'flex-end' }]}>
      {/* a monogram disc in the club's second colour: never the club's crest */}
      <View style={[st.mono, { backgroundColor: second, borderColor: ink === '#FFFFFF' ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.35)' }]}>
        <Text style={[st.monoText, { color: inkOn(second) }]} numberOfLines={1}>{team?.tla ?? '?'}</Text>
      </View>
      <Text numberOfLines={2} style={[st.teamName, { color: ink, textAlign: align, ...(width ? nameSize(team?.short_name ?? 'To be confirmed', width) : null), opacity: width ? 1 : 0 }, ink === '#FFFFFF' ? st.shadow : null]}>
        {team?.short_name ?? 'To be confirmed'}
      </Text>
    </View>
  );
}

function Stepper({ value, enabled, onChange, label }: { value: number | null; enabled: boolean; onChange: (d: number) => void; label: string }) {
  const bump = useRef(new Animated.Value(1)).current;
  const last = useRef(value);
  useEffect(() => {
    if (last.current !== value && value !== null) {
      bump.setValue(1.25);
      Animated.spring(bump, { toValue: 1, useNativeDriver: native, speed: 24, bounciness: 14 }).start();
    }
    last.current = value;
  }, [value, bump]);
  return (
    <View style={st.stepper} accessibilityLabel={`${label}: ${value ?? 'not set'}`}>
      {enabled ? <StepBtn icon="add" onPress={() => onChange(1)} label={`More ${label}`} /> : <View style={st.stepGap} />}
      <Animated.View style={[st.goalBox, value === null && st.goalEmpty, { transform: [{ scale: bump }] }]}>
        <Text style={[st.goal, value === null && { color: 'rgba(255,255,255,0.45)' }]}>{value ?? '–'}</Text>
      </Animated.View>
      {enabled ? <StepBtn icon="remove" onPress={() => onChange(-1)} label={`Fewer ${label}`} disabled={!value} /> : <View style={st.stepGap} />}
    </View>
  );
}

function StepBtn({ icon, onPress, label, disabled }: { icon: 'add' | 'remove'; onPress: () => void; label: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [st.stepBtn, pressed && { backgroundColor: 'rgba(255,255,255,0.35)', transform: [{ scale: 0.92 }] }, disabled && { opacity: 0.35 }]}
    >
      <Ionicons name={icon} size={16} color="#FFFFFF" />
    </Pressable>
  );
}

function StateTag({ state, match }: { state: ReturnType<typeof stateOf>; match: Match }) {
  if (state === 'live') return <LiveTag />;
  const label = state === 'final' ? 'FULL TIME' : state === 'off' ? match.status.replace('_', ' ') : state === 'locked' ? (match.status === 'POSTPONED' ? 'POSTPONED' : 'LOCKED') : kickoffTime(match.kickoff);
  return (
    <View style={st.tag}>
      {state === 'locked' ? <Ionicons name="lock-closed" size={10} color="#FFFFFF" /> : null}
      <Text style={st.tagText}>{label}</Text>
    </View>
  );
}

function LiveTag() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    a.start();
    return () => a.stop();
  }, [pulse]);
  return (
    <View style={[st.tag, { backgroundColor: c.push }]}>
      <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }} />
      <Text style={st.tagText}>LIVE</Text>
    </View>
  );
}

/** +5 / +3 / 0, popping in the first time it's seen. */
export function PointsBadge({ points }: { points: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 16 }).start();
  }, [pop]);
  const col = points === 5 ? c.push : points === 3 ? c.primary : 'rgba(255,255,255,0.3)';
  const ink = points === 3 ? c.onPrimary : '#FFFFFF';
  return (
    <Animated.View style={[st.pts, { backgroundColor: col, transform: [{ scale: pop }] }]}>
      <Text style={[st.ptsText, { color: ink }]}>{points === 5 ? 'EXACT +5' : points === 3 ? 'RESULT +3' : '0 PTS'}</Text>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: radius.lg, overflow: 'hidden', minHeight: 132, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: '#20102C' },
  cardStars: { borderColor: 'rgba(201,211,230,0.35)' },
  inner: { padding: 12, gap: 8 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 22 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  side: { flex: 1, gap: 6, minWidth: 0 },
  mono: { minWidth: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 2, paddingHorizontal: 4 },
  monoText: { fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 0.5 },
  teamName: { fontFamily: font.displayHeavy, fontSize: 16, lineHeight: 19, textTransform: 'uppercase' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  centre: { alignItems: 'center', justifyContent: 'center', minWidth: 112 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  colon: { fontFamily: font.mono, fontSize: 22, color: '#FFFFFF', opacity: 0.7 },
  stepper: { alignItems: 'center', gap: 4 },
  stepBtn: { width: 30, height: 24, borderRadius: radius.sm, backgroundColor: 'rgba(0,0,0,0.38)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  stepGap: { height: 0 },
  goalBox: { width: 44, height: 46, borderRadius: radius.md, backgroundColor: 'rgba(10,4,16,0.82)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  goalEmpty: { borderStyle: 'dashed', backgroundColor: 'rgba(10,4,16,0.5)' },
  goal: { fontFamily: font.mono, fontSize: 26, color: '#FFFFFF' },
  result: { fontFamily: font.mono, fontSize: 32, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 6 },
  dash: { fontSize: 24, opacity: 0.8 },
  yours: { fontFamily: font.bodySemi, fontSize: 12, color: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden', marginTop: 2 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  tagText: { fontFamily: font.mono, fontSize: 11, color: '#FFFFFF', letterSpacing: 0.6 },
  savedText: { fontFamily: font.mono, fontSize: 11, color: c.primary, letterSpacing: 0.6, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 3 },
  pts: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill },
  ptsText: { fontFamily: font.mono, fontSize: 11, letterSpacing: 0.5 },
});
