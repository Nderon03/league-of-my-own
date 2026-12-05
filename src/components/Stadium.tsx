/**
 * The atmosphere behind each competition: the Premier League in deep purple with sharp shards of
 * light, the Champions League in midnight navy under a sky of twinkling stars. Colours and mood
 * only: no logos. Plus the switch between the two, which slides and re-lights the whole screen.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, G, LinearGradient, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { COMP_THEME, c, font, radius, fg, shade, wash } from '@/theme/tokens';
import type { CompId } from '@/lib/types';
import { useReducedMotion } from './CardFx';

const native = Platform.OS !== 'web';
const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
export const star = (cx: number, cy: number, r: number, inner = 0.45) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

/** Full-screen backdrop for a competition. Sits behind everything (absolute, no touches). */
export function CompBackdrop({ comp, height }: { comp: CompId; height?: number }) {
  const { width, height: winH } = useWindowDimensions();
  const h = height ?? winH;
  const fade = useRef(new Animated.Value(comp === 'CL' ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: comp === 'CL' ? 1 : 0, duration: 450, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }).start();
  }, [comp, fade]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <PLSky width={width} height={h} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <CLSky width={width} height={h} />
      </Animated.View>
    </View>
  );
}

function PLSky({ width, height }: { width: number; height: number }) {
  const t = COMP_THEME.PL;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="plbg" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={t.bg[0]} />
          <Stop offset="1" stopColor={t.bg[1]} />
        </LinearGradient>
        <RadialGradient id="plglow" cx="85%" cy="0%" r="70%">
          <Stop offset="0" stopColor={t.glow} stopOpacity={0.35} />
          <Stop offset="1" stopColor={t.glow} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="plglow2" cx="0%" cy="35%" r="55%">
          <Stop offset="0" stopColor={t.accent} stopOpacity={0.16} />
          <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#plbg)" />
      <Rect x={0} y={0} width={width} height={height} fill="url(#plglow)" />
      <Rect x={0} y={0} width={width} height={height} fill="url(#plglow2)" />
      {/* angular shards of light, like a broadcast graphic */}
      <G opacity={0.5}>
        <Polygon points={`${width * 0.55},0 ${width * 0.78},0 ${width * 0.38},${height * 0.32}`} fill="#FFFFFF" opacity={0.05} />
        <Polygon points={`${width * 0.82},0 ${width},0 ${width},${height * 0.08} ${width * 0.6},${height * 0.4}`} fill={t.glow} opacity={0.12} />
        <Polygon points={`0,${height * 0.55} ${width * 0.22},${height * 0.42} ${width * 0.1},${height * 0.72}`} fill={t.accent} opacity={0.07} />
        <Polygon points={`${width},${height * 0.6} ${width},${height * 0.9} ${width * 0.7},${height}`} fill="#FFFFFF" opacity={0.04} />
      </G>
    </Svg>
  );
}

function CLSky({ width, height }: { width: number; height: number }) {
  const t = COMP_THEME.CL;
  const stars = useMemo(() => Array.from({ length: 46 }, (_, i) => ({ x: rand(i, 2) * width, y: rand(i, 3) * height, r: 0.6 + rand(i, 4) * 1.6 })), [width, height]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="clbg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.bg[0]} />
            <Stop offset="1" stopColor={t.bg[1]} />
          </LinearGradient>
          <RadialGradient id="clglow" cx="50%" cy="-5%" r="75%">
            <Stop offset="0" stopColor={t.glow} stopOpacity={0.45} />
            <Stop offset="1" stopColor={t.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#clbg)" />
        <Rect x={0} y={0} width={width} height={height} fill="url(#clglow)" />
        {stars.map((s, i) => <Rect key={i} x={s.x} y={s.y} width={s.r} height={s.r} fill="#FFFFFF" opacity={0.25 + rand(i, 5) * 0.4} />)}
        {/* a ring of stars, like the anthem's ball, faint in the corner */}
        <G opacity={0.12}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            const cx = width * 0.86 + Math.cos(a) * 52;
            const cy = height * 0.1 + Math.sin(a) * 52;
            return <Polygon key={i} points={star(cx, cy, 14)} fill="#FFFFFF" />;
          })}
        </G>
      </Svg>
      <Twinkles width={width} height={height} />
    </View>
  );
}

/** A handful of stars that softly pulse. */
function Twinkles({ width, height }: { width: number; height: number }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return <>{Array.from({ length: 9 }, (_, i) => <Twinkle key={i} i={i} x={rand(i, 21) * width} y={rand(i, 22) * height * 0.7} />)}</>;
}
function Twinkle({ i, x, y }: { i: number; x: number; y: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.delay(rand(i, 23) * 3000),
      Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(v, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    a.start();
    return () => a.stop();
  }, [i, v]);
  const size = 10 + rand(i, 24) * 8;
  return (
    <Animated.View style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      <Svg width={size} height={size}>
        <Polygon points={star(size / 2, size / 2, size / 2, 0.3)} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}

/** PREMIER LEAGUE | CHAMPIONS LEAGUE: a sliding switch. */
export function CompSwitch({ value, onChange }: { value: CompId; onChange: (v: CompId) => void }) {
  const x = useRef(new Animated.Value(value === 'CL' ? 1 : 0)).current;
  const [w, setW] = React.useState(0);
  useEffect(() => {
    Animated.spring(x, { toValue: value === 'CL' ? 1 : 0, useNativeDriver: native, speed: 16, bounciness: 6 }).start();
  }, [value, x]);
  const half = w / 2;
  const theme = COMP_THEME[value];
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', backgroundColor: shade(0.32), borderRadius: radius.pill, padding: 3, borderWidth: 1, borderColor: wash(0.12) }}
    >
      {w > 0 ? (
        <Animated.View
          style={{
            position: 'absolute', top: 3, bottom: 3, left: 3, width: half - 3, borderRadius: radius.pill, backgroundColor: theme.accent,
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, half - 3] }) }],
          }}
        />
      ) : null}
      {(['PL', 'CL'] as CompId[]).map((id) => {
        const on = id === value;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(id)} style={{ flex: 1, paddingVertical: 8, alignItems: 'center' }}>
            <Text numberOfLines={1} style={{ fontFamily: font.displayHeavy, fontSize: 13, letterSpacing: 0.8, color: on ? COMP_THEME[id].onAccent : fg(0.72) }}>
              {id === 'PL' ? 'PREMIER LEAGUE' : 'CHAMPIONS LEAGUE'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The three-tier points key, shown under the matchday header. */
export function PointsKey() {
  return (
    <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: fg(0.75) }}>
        <Text style={{ color: c.primary }}>● </Text>Right result <Text style={{ fontFamily: font.mono, color: c.primary }}>+3</Text>
      </Text>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: fg(0.75) }}>
        <Text style={{ color: c.push }}>● </Text>Exact score <Text style={{ fontFamily: font.mono, color: c.push }}>+5</Text>
      </Text>
      <Text style={{ fontFamily: font.body, fontSize: 11.5, color: fg(0.6), textAlign: 'center', width: '100%' }}>
        Bonuses: fewer people called it, derbies ×2, your club ×2, upsets up to +3, half-time calls +2
      </Text>
    </View>
  );
}
