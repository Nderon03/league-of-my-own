/**
 * A match card, kept clean: a dark card with each club's colour as a soft glow from its own side
 * and a kit swatch by its name (never a crest). Tap anywhere on it, pick the numbers (it hops from
 * home to away), tick Confirm; Submit then sends every confirmed card at once. Once it kicks off it locks; at full time the
 * real score lands and your points pop in (+5 exact in pink, +3 result in green).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { c, font, radius, themed } from '@/theme/tokens';
import type { Match, Prediction, Team } from '@/lib/types';
import { liveClock, liveLabel, livePoints, pointsFor, stateOf } from '@/lib/matchday';
import { matchPoints } from '@/lib/progress';
import type { MatePick } from '@/lib/data';
import { PicksWithReactions } from './Reactions';
import { useAuth } from '@/providers/AuthProvider';
import type { Draft, Side } from '@/lib/drafts';

const native = Platform.OS !== 'web';
const tap = () => { if (native) Haptics.selectionAsync().catch(() => {}); };

/**
 * Long names get smaller so no word ever breaks across lines ("BOURNEMOUTH", "MÖNCHENGLADBACH"):
 * the longest word has to fit the width the side has.
 */
export function nameSize(name: string, width: number) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const fontSize = Math.max(11, Math.min(15, Math.floor((width / (longest * 0.6)) * 2) / 2));
  return { fontSize, lineHeight: Math.round(fontSize * 1.2) };
}

/** a readable colour on top of a background */
export function inkOn(hex: string) {
  return lum(hex) > 0.62 ? '#120818' : '#FFFFFF';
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
/** white kits glow grey-white, not a flat blank: lift near-white and near-black so the glow shows */
const glowOf = (hex: string) => (lum(hex) > 0.9 ? '#D9DEE8' : lum(hex) < 0.08 ? '#5A5A66' : hex);

const kickoffTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export interface MatchCardProps {
  match: Match;
  home?: Team;
  away?: Team;
  prediction?: Prediction;
  now: number;
  /** a score you've typed but not saved */
  draft?: Draft;
  /** which box is open for typing on this card ('confirm': open, no box picked) */
  editing?: Side | 'confirm' | null;
  onEdit?: (side: Side | 'confirm' | null) => void;
  onType?: (side: Side, n: number) => void;
  /** tick: this score's done (sent with the rest on Submit) */
  onConfirm?: () => void;
  /** what the Confirm button says */
  confirmLabel?: string;
  onOpen?: () => void;
  /** Champions League: a cooler edge */
  stars?: boolean;
  accent?: string;
  /** friends' and group-mates' picks, once it's kicked off */
  mates?: MatePick[];
  /** bonuses and bold call (under the card) */
  extras?: React.ReactNode;
}

export function MatchCard({ match, home, away, prediction, now, draft, editing = null, onEdit, onType, onConfirm, confirmLabel = 'Confirm', onOpen, stars, accent = c.primary, mates, extras }: MatchCardProps) {
  const state = stateOf(match, now);
  const open = state === 'open' && !!onType;
  const [hc, ac] = sideColours(home, away);
  const pts = pointsFor(match, prediction);
  const live = state === 'live' && match.live_home != null && match.live_away != null;
  const nowPts = live ? livePoints(match, prediction) : null;
  const shown: Draft | null = draft ?? (prediction ? { h: prediction.home, a: prediction.away } : null);
  const dirty = !!draft;
  const ticked = !!draft?.ok;
  // before kick-off a tap anywhere opens it for typing; after, a tap opens how everyone called it
  const canOpen = !!onOpen && !open;
  const tappable = canOpen || open;
  const Wrap = (tappable ? Pressable : View) as React.ComponentType<React.ComponentProps<typeof Pressable>>;
  const startEditing = () => {
    tap();
    if (editing) { onEdit?.(null); return; }
    onEdit?.(shown?.h == null ? 'h' : shown?.a == null ? 'a' : dirty ? 'confirm' : 'h');
  };
  const wrapProps = canOpen
    ? { onPress: onOpen, accessibilityRole: 'button' as const, accessibilityLabel: `${home?.short_name ?? 'TBC'} against ${away?.short_name ?? 'TBC'}, details` }
    // while open, the two goal boxes are the buttons; the card itself is only a bigger touch area
    // (not a button too, so nothing interactive sits inside another button)
    : open ? { onPress: startEditing, accessible: false, focusable: false } : {};

  return (
    <View style={[st.card, stars && st.cardStars, (dirty || editing) && { borderColor: ticked ? accent : 'rgba(255,255,255,0.32)' }, ticked && { borderWidth: 1.5 }]}>
      <Glow home={glowOf(hc)} away={glowOf(ac)} />
      <Wrap {...wrapProps} style={st.inner}>
        <View style={st.topRow}>
          <View style={{ flex: 1 }} />
          <StateTag state={state} match={match} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {ticked ? <View style={[st.tick, { backgroundColor: accent }]}><Ionicons name="checkmark" size={11} color={inkOn(accent)} /><Text style={[st.unsaved, { color: inkOn(accent) }]}>CONFIRMED</Text></View>
              : dirty ? <Text style={[st.unsaved, { color: 'rgba(255,255,255,0.7)' }]}>NOT CONFIRMED</Text>
              : pts !== null ? <PointsBadge points={pts} />
              : nowPts !== null ? <PointsBadge points={nowPts} live />
              : prediction && state === 'open' ? <Ionicons name="checkmark-circle" size={15} color="rgba(255,255,255,0.55)" accessibilityLabel="Saved" />
              : canOpen ? <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.5)" />
              : null}
          </View>
        </View>

        <View style={st.body}>
          <TeamSide team={home} colour={hc} align="right" />
          <View style={st.centre}>
            {state === 'final' || live ? (
              <View style={{ alignItems: 'center', gap: 3 }}>
                <Text style={[st.result, live && { color: c.push }]}>{live ? match.live_home : match.home_goals}<Text style={st.dash}> – </Text>{live ? match.live_away : match.away_goals}</Text>
                <Text style={st.yours}>{prediction ? `You ${prediction.home}–${prediction.away}${live && nowPts !== null ? ` · ${nowPts ? `+${nowPts}` : '0'} if it ended now` : ''}` : 'No prediction'}</Text>
              </View>
            ) : (
              <View style={st.scoreRow}>
                <GoalBox value={shown?.h ?? null} open={open} focused={editing === 'h'} dirty={dirty} accent={accent} label={`${home?.short_name ?? 'Home'} goals`} onPress={() => { tap(); onEdit?.(editing === 'h' ? 'confirm' : 'h'); }} />
                <GoalBox value={shown?.a ?? null} open={open} focused={editing === 'a'} dirty={dirty} accent={accent} label={`${away?.short_name ?? 'Away'} goals`} onPress={() => { tap(); onEdit?.(editing === 'a' ? 'confirm' : 'a'); }} />
              </View>
            )}
          </View>
          <TeamSide team={away} colour={ac} align="left" />
        </View>
      </Wrap>
      {/* outside the card's own button, so it is its own button */}
      {mates?.length && state !== 'open' ? (
        <View style={st.matesWrap}>
          <MatesRow mates={mates} match={match} live={live} home={home?.short_name ?? 'Home'} away={away?.short_name ?? 'Away'} mine={prediction} />
        </View>
      ) : null}
      {extras}

      {open && editing ? (
        <View style={st.panel}>
          {editing !== 'confirm' ? (
            <NumberRow
              label={`${(editing === 'h' ? home : away)?.short_name ?? (editing === 'h' ? 'Home' : 'Away')} goals`}
              value={shown?.[editing] ?? null}
              accent={accent}
              onPick={(n) => { tap(); onType!(editing, n); }}
            />
          ) : null}
          <ConfirmRow
            score={shown}
            dirty={dirty}
            accent={accent}
            label={confirmLabel}
            onConfirm={() => { if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); onConfirm?.(); }}
            onClose={() => onEdit?.(null)}
          />
        </View>
      ) : null}
    </View>
  );
}

/** The card: deep and quiet, each club's colour glowing in from its own edge. */
function Glow({ home, away }: { home: string; away: string }) {
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const id = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => { setW(e.nativeEvent.layout.width); setH(e.nativeEvent.layout.height); }}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={home} stopOpacity={0.42} />
              <Stop offset="1" stopColor={home} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id={`${id}a`} x1="1" y1="0" x2="0" y2="0">
              <Stop offset="0" stopColor={away} stopOpacity={0.42} />
              <Stop offset="1" stopColor={away} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={w * 0.45} height={h} fill={`url(#${id}h)`} />
          <Rect x={w * 0.55} y={0} width={w * 0.45} height={h} fill={`url(#${id}a)`} />
          {/* each club's colour as a slim edge */}
          <Rect x={0} y={0} width={4} height={h} fill={home} />
          <Rect x={w - 4} y={0} width={4} height={h} fill={away} />
        </Svg>
      ) : null}
    </View>
  );
}

function TeamSide({ team, colour, align }: { team?: Team; colour: string; align: 'left' | 'right' }) {
  const [width, setWidth] = useState(0);
  // on the narrowest phones a long name that won't fit at a readable size shows the club code (BOU)
  const full = team?.short_name ?? 'TBC';
  const longest = Math.max(...full.split(/\s+/).map((w) => w.length));
  const name = width && team?.tla && width / (longest * 0.6) < 11 ? team.tla : full;
  const swatch = (
    <View style={[st.kit, { backgroundColor: colour, borderColor: team?.secondary_color ?? 'rgba(255,255,255,0.6)' }]} />
  );
  return (
    <View style={[st.side, { justifyContent: align === 'right' ? 'flex-end' : 'flex-start' }]}>
      {align === 'left' ? swatch : null}
      <View style={{ flex: 1, minWidth: 0 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Text numberOfLines={2} style={[st.teamName, { textAlign: align, ...(width ? nameSize(name, width) : null), opacity: width ? 1 : 0 }]}>{name}</Text>
      </View>
      {align === 'right' ? swatch : null}
    </View>
  );
}

function GoalBox({ value, open, focused, dirty, accent, label, onPress }: { value: number | null; open: boolean; focused: boolean; dirty: boolean; accent: string; label: string; onPress: () => void }) {
  const bump = useRef(new Animated.Value(1)).current;
  const last = useRef(value);
  useEffect(() => {
    if (last.current !== value && value !== null) {
      bump.setValue(1.18);
      Animated.spring(bump, { toValue: 1, useNativeDriver: native, speed: 24, bounciness: 12 }).start();
    }
    last.current = value;
  }, [value, bump]);
  return (
    <Pressable onPress={onPress} disabled={!open} accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? 'not set'}`} hitSlop={4}>
      <Animated.View style={[st.goalBox, value === null && open && st.goalEmpty, focused && { borderColor: accent, borderWidth: 2, backgroundColor: 'rgba(255,255,255,0.14)' }, !open && st.goalLocked, { transform: [{ scale: bump }] }]}>
        <Text style={[st.goal, value === null && { color: 'rgba(255,255,255,0.6)' }, dirty && value !== null && { color: accent }]}>{value ?? '–'}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Under the numbers: your score so far and the tick that confirms it. */
function ConfirmRow({ score, dirty, accent, label, onConfirm, onClose }: { score: Draft | null; dirty: boolean; accent: string; label: string; onConfirm: () => void; onClose: () => void }) {
  const done = !!score && score.h !== null && score.a !== null;
  if (!dirty) {
    return (
      <View style={st.confirmRow}>
        <Text style={st.confirmText}>{score && done ? `Saved ${score.h}–${score.a}. Tap a number to change it.` : 'Pick both scores'}</Text>
        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" style={st.closeBtn}><Text style={st.closeText}>Done</Text></Pressable>
      </View>
    );
  }
  return (
    <View style={st.confirmRow}>
      <Text style={st.confirmText}>{done ? `Your call: ${score!.h}–${score!.a}` : 'Pick both scores'}</Text>
      <Pressable
        onPress={onConfirm}
        disabled={!done}
        accessibilityRole="button"
        accessibilityLabel={done ? `${label} ${score!.h}–${score!.a}` : label}
        style={({ pressed }) => [st.confirmBtn, { backgroundColor: accent, opacity: done ? 1 : 0.35 }, pressed && { transform: [{ scale: 0.96 }] }]}
      >
        <Ionicons name="checkmark" size={16} color={inkOn(accent)} />
        <Text style={[st.confirmBtnText, { color: inkOn(accent) }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

/** 0–9 under the card, for the box you tapped. */
function NumberRow({ label, value, accent, onPick }: { label: string; value: number | null; accent: string; onPick: (n: number) => void }) {
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  }, [rise]);
  return (
    <Animated.View style={[st.numbers, { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [-4, 0] }) }] }]}>
      <Text style={st.numbersLabel}>{label.toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {Array.from({ length: 10 }, (_, n) => {
          const on = value === n;
          return (
            <Pressable key={n} onPress={() => onPick(n)} accessibilityRole="button" accessibilityLabel={`${n}`} style={({ pressed }) => [st.num, on && { backgroundColor: accent }, pressed && { transform: [{ scale: 0.92 }] }]}>
              <Text style={[st.numText, on && { color: c.onPrimary }]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

function StateTag({ state, match }: { state: ReturnType<typeof stateOf>; match: Match }) {
  if (state === 'live') return <LiveTag clock={liveClock(match, Date.now())} />;
  const label = state === 'final' ? 'FULL TIME' : state === 'off' ? match.status.replace('_', ' ') : state === 'locked' ? (match.status === 'POSTPONED' ? 'POSTPONED' : 'LOCKED') : kickoffTime(match.kickoff);
  return (
    <View style={st.tag}>
      {state === 'locked' ? <Ionicons name="lock-closed" size={10} color="rgba(255,255,255,0.7)" /> : null}
      <Text style={st.tagText}>{label}</Text>
    </View>
  );
}

function LiveTag({ clock }: { clock: string | null }) {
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
    <View style={[st.tag, { backgroundColor: c.pushFill, paddingHorizontal: 8 }]}>
      <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }} />
      <Text style={[st.tagText, { color: '#FFFFFF' }]}>{liveLabel(clock)}</Text>
    </View>
  );
}

/** "Priya 2–1 · Tom 1–1 · +2": your mates' calls, coloured by what they're getting. */
function MatesRow({ mates, match, live, home, away, mine }: { mates: MatePick[]; match: Match; live: boolean; home: string; away: string; mine?: Prediction }) {
  const [open, setOpen] = useState(false);
  const { userId } = useAuth();
  const h = live ? match.live_home : match.home_goals;
  const a = live ? match.live_away : match.away_goals;
  const ptsOf = (p: MatePick) => (h == null || a == null ? null : matchPoints(p.home, p.away, h, a));
  const sorted = [...mates].sort((x, y) => (ptsOf(y) ?? 0) - (ptsOf(x) ?? 0) || x.name.localeCompare(y.name));
  const shown = sorted.slice(0, 3);
  return (
    <Pressable onPress={() => setOpen(true)} hitSlop={{ top: 6, bottom: 8 }} style={st.mates} accessibilityRole="button" accessibilityLabel={`Your mates: ${sorted.map((p) => `${p.name} ${p.home}–${p.away}`).join(', ')}. Open to react`}>
      {shown.map((p) => {
        const pts = ptsOf(p);
        const col = pts === 5 ? c.push : pts === 3 ? c.primary : null;
        return (
          <View key={p.user_id} style={st.mate}>
            <View style={[st.mateDot, { backgroundColor: col ?? 'rgba(255,255,255,0.25)' }]}>
              <Text style={[st.mateInitial, pts === 3 && { color: c.onPrimary }]}>{p.name.slice(0, 1).toUpperCase()}</Text>
            </View>
            <Text style={st.mateText} numberOfLines={1}>{p.name.split(' ')[0]} {p.home}–{p.away}</Text>
          </View>
        );
      })}
      {sorted.length > 3 ? <Text style={st.mateText}>+{sorted.length - 3}</Text> : null}
      <Ionicons name="happy-outline" size={14} color="rgba(255,255,255,0.6)" />
      {open ? (
        <Modal transparent animationType="slide" visible onRequestClose={() => setOpen(false)}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={() => setOpen(false)} accessibilityLabel="Close" />
          <View style={{ maxHeight: '75%', backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 26, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Text style={{ flex: 1, fontFamily: font.displayHeavy, fontSize: 18, color: c.text }} numberOfLines={1}>{home} v {away}: the calls</Text>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}><Ionicons name="close" size={22} color={c.text} /></Pressable>
            </View>
            <ScrollView>
              <PicksWithReactions rows={[
                ...(mine && userId ? [{ owner: userId, name: 'You', pick: `${mine.home}–${mine.away}`, target: `m:${match.id}`, tone: toneOf(ptsOf({ user_id: userId, name: '', home: mine.home, away: mine.away })) }] : []),
                ...sorted.map((p) => ({ owner: p.user_id, name: p.name, pick: `${p.home}–${p.away}`, target: `m:${match.id}`, tone: toneOf(ptsOf(p)) })),
              ]} />
            </ScrollView>
          </View>
        </Modal>
      ) : null}
    </Pressable>
  );
}

const toneOf = (pts: number | null) => (pts === 5 ? c.push : pts === 3 ? c.primary : undefined);

/** +5 / +3 / 0, popping in the first time it's seen. */
/** Live: an outline with "NOW" (what you'd get if it ended now), never the solid final badge. */
export function PointsBadge({ points, live }: { points: number; live?: boolean }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 16 }).start();
  }, [pop]);
  const col = points === 5 ? c.push : points === 3 ? c.primary : 'rgba(255,255,255,0.16)';
  const ink = points === 3 ? c.onPrimary : '#FFFFFF';
  return (
    <Animated.View
      style={[st.pts, { backgroundColor: col, transform: [{ scale: pop }] }, live && { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: points ? col : 'rgba(255,255,255,0.5)', paddingVertical: 1 }]}
      accessibilityLabel={live ? `${points} points if it ended now` : undefined}
    >
      <Text style={[st.ptsText, { color: live ? '#FFFFFF' : ink }]}>{live ? 'NOW ' : ''}{points === 5 ? '+5' : points === 3 ? '+3' : '0'}</Text>
    </Animated.View>
  );
}

const st = themed(() => StyleSheet.create({
  // no text selection on a drag, so a swipe always swipes
  card: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(14,6,22,0.78)', ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null) },
  cardStars: { backgroundColor: 'rgba(5,10,30,0.8)', borderColor: 'rgba(201,211,230,0.14)' },
  inner: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 12, gap: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', minHeight: 20 },
  body: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  kit: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  teamName: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 18, color: '#FFFFFF' },
  centre: { alignItems: 'center', justifyContent: 'center', minWidth: 92 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goalBox: { width: 42, height: 44, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  goalEmpty: { borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)' },
  goalLocked: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'transparent' },
  goal: { fontFamily: font.mono, fontSize: 22, color: '#FFFFFF' },
  result: { fontFamily: font.mono, fontSize: 26, color: '#FFFFFF' },
  dash: { fontSize: 20, opacity: 0.6 },
  yours: { fontFamily: font.body, fontSize: 11.5, color: 'rgba(255,255,255,0.65)' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 2, paddingVertical: 2, borderRadius: radius.pill },
  tagText: { fontFamily: font.mono, fontSize: 11, color: 'rgba(255,255,255,0.7)', letterSpacing: 0.6 },
  unsaved: { fontFamily: font.mono, fontSize: 11, letterSpacing: 0.6 },
  pts: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, minWidth: 30, alignItems: 'center' },
  ptsText: { fontFamily: font.mono, fontSize: 11.5, letterSpacing: 0.3 },
  matesWrap: { paddingHorizontal: 14, marginTop: -6, paddingBottom: 12 },
  mates: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 4, minHeight: 28 },
  mate: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: 110 },
  mateDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  mateInitial: { fontFamily: font.bodySemi, fontSize: 11, color: '#FFFFFF' },
  mateText: { fontFamily: font.body, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  panel: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  numbers: { paddingHorizontal: 10, gap: 6, paddingTop: 8 },
  confirmRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  confirmText: { flex: 1, fontFamily: font.body, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  confirmBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 16, borderRadius: radius.pill },
  confirmBtnText: { fontFamily: font.bodySemi, fontSize: 14.5 },
  closeBtn: { height: 38, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  closeText: { fontFamily: font.bodySemi, fontSize: 14, color: '#FFFFFF' },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill },
  numbersLabel: { fontFamily: font.mono, fontSize: 11, color: 'rgba(255,255,255,0.55)', letterSpacing: 0.8, textAlign: 'center' },
  num: { flex: 1, height: 38, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: font.mono, fontSize: 17, color: '#FFFFFF' },
}));
