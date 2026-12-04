/**
 * The player card's extras: background patterns and animated effects. SVG for drawing, Animated
 * for movement (so it runs on phones and the web alike).
 * Effects sit still when the phone asks for reduced motion.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Pattern as SvgPattern, Polygon, Rect, Stop } from 'react-native-svg';
import { c } from '@/theme/tokens';
import type { Look } from '@/lib/cosmetics';

const native = Platform.OS !== 'web';
const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
/** the same "random" numbers every render, so nothing jumps */
const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove?.();
  }, []);
  return reduced;
}

// ── Patterns ────────────────────────────────────────────────────────────────────────────────
export function CardPattern({ look, width, height }: { look: Look; width: number; height: number }) {
  const id = useSvgId();
  const acc = look.kit.accent;
  const b = look.kit.colors[1];
  const k = look.pattern.key;
  const W = width;
  const H = height;
  return (
    <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <SvgPattern id={`net${id}`} width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Path d="M0 0 L14 0 M0 0 L0 14" stroke="#FFFFFF" strokeWidth={0.9} opacity={0.16} />
        </SvgPattern>
        <SvgPattern id={`scarf${id}`} width={36} height={36} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <Rect x={0} y={0} width={18} height={36} fill={acc} opacity={0.16} />
        </SvgPattern>
        <LinearGradient id={`beam${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {k === 'pitch'
        ? Array.from({ length: 8 }, (_, i) => <Rect key={i} x={(i * W) / 8} y={0} width={W / 16} height={H} fill="#FFFFFF" opacity={0.045} />)
        : null}
      {k === 'net' ? <Rect x={0} y={0} width={W} height={H} fill={`url(#net${id})`} /> : null}
      {k === 'chalk' ? (
        <G opacity={0.22} stroke="#FFFFFF" strokeWidth={1.5} fill="none">
          <Rect x={W * 0.04} y={H * 0.06} width={W * 0.92} height={H * 0.88} />
          <Line x1={W * 0.5} y1={H * 0.06} x2={W * 0.5} y2={H * 0.94} />
          <Circle cx={W * 0.5} cy={H * 0.5} r={H * 0.16} />
          {[[0.2, 0.3], [0.22, 0.7], [0.36, 0.5]].map(([x, y], i) => <Path key={i} d={`M${W * x - 5} ${H * y - 5} L${W * x + 5} ${H * y + 5} M${W * x + 5} ${H * y - 5} L${W * x - 5} ${H * y + 5}`} />)}
          {[[0.64, 0.35], [0.7, 0.65]].map(([x, y], i) => <Circle key={i} cx={W * x} cy={H * y} r={5} />)}
          <Path d={`M${W * 0.36} ${H * 0.5} C${W * 0.5} ${H * 0.3} ${W * 0.6} ${H * 0.25} ${W * 0.8} ${H * 0.4}`} strokeDasharray="5 5" />
          <Polygon points={`${W * 0.8},${H * 0.4} ${W * 0.78},${H * 0.33} ${W * 0.74},${H * 0.4}`} fill="#FFFFFF" />
        </G>
      ) : null}
      {k === 'terrace'
        ? Array.from({ length: 9 }, (_, row) => (
          <G key={row}>
            {Array.from({ length: 22 }, (_, i) => (
              <Circle key={i} cx={(i + (row % 2) * 0.5) * (W / 21)} cy={H * 0.05 + row * (H / 10)} r={2 + rand(row * 31 + i) * 1.6} fill={rand(row * 17 + i, 3) > 0.82 ? acc : '#FFFFFF'} opacity={0.08 + rand(row * 13 + i, 5) * 0.1} />
            ))}
          </G>
        ))
        : null}
      {k === 'centre' ? (
        <G opacity={0.2} stroke="#FFFFFF" strokeWidth={2} fill="none">
          <Line x1={W * 0.72} y1={0} x2={W * 0.72} y2={H} />
          <Circle cx={W * 0.72} cy={H * 0.5} r={H * 0.32} />
          <Circle cx={W * 0.72} cy={H * 0.5} r={3} fill="#FFFFFF" />
        </G>
      ) : null}
      {k === 'scarf' ? <Rect x={0} y={0} width={W} height={H} fill={`url(#scarf${id})`} /> : null}
      {k === 'lights' ? (
        <G>
          {[0.12, 0.88].map((x, i) => (
            <G key={i}>
              <Polygon points={`${W * x - 10},0 ${W * x + 10},0 ${W * (x < 0.5 ? x + 0.42 : x - 0.42)},${H} ${W * (x < 0.5 ? x + 0.12 : x - 0.12)},${H}`} fill={`url(#beam${id})`} />
              {[0, 1, 2].map((j) => <Rect key={j} x={W * x - 10 + j * 7} y={3} width={5} height={5} rx={1} fill="#FFFFFF" opacity={0.75} />)}
            </G>
          ))}
        </G>
      ) : null}
      {k === 'starball' ? (
        <G opacity={0.2}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            const cx = W * 0.76 + Math.cos(a) * H * 0.3;
            const cy = H * 0.5 + Math.sin(a) * H * 0.3;
            return <Polygon key={i} points={starPts(cx, cy, H * 0.07)} fill="#FFFFFF" />;
          })}
          {Array.from({ length: 24 }, (_, i) => <Rect key={`s${i}`} x={rand(i, 41) * W} y={rand(i, 42) * H} width={1.6} height={1.6} fill="#FFFFFF" />)}
        </G>
      ) : null}

      {/* a soft vignette so text always reads */}
      <Rect x={0} y={H * 0.55} width={W} height={H * 0.45} fill={b} opacity={0.2} />
    </Svg>
  );
}

const starPts = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(' ');

// ── Effects ─────────────────────────────────────────────────────────────────────────────────
function useLoop(duration: number, delay = 0, reduced = false) {
  const v = useRef(new Animated.Value(reduced ? 0.5 : 0)).current;
  useEffect(() => {
    if (reduced) { v.setValue(0.5); return; }
    const anim = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: native }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay, reduced]);
  return v;
}

export function Shimmer({ width, height, reduced }: { width: number; height: number; reduced: boolean }) {
  const t = useLoop(1800, 2200, reduced);
  const id = useSvgId();
  const band = width * 0.35;
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-band * 1.5, width + band] });
  if (reduced) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -height * 0.3, left: 0, width: band, height: height * 1.6, transform: [{ translateX: x }, { rotate: '18deg' }] }}>
      <Svg width={band} height={height * 1.6}>
        <Defs>
          <LinearGradient id={`sh${id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#fff" stopOpacity={0.22} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={band} height={height * 1.6} fill={`url(#sh${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Drop({ i, width, height, reduced }: { i: number; width: number; height: number; reduced: boolean }) {
  const t = useLoop(500 + rand(i) * 400, rand(i, 7) * 900, reduced);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [-20, height + 20] });
  return <Animated.View style={{ position: 'absolute', left: rand(i, 8) * width, top: 0, width: 1.5, height: 12 + rand(i, 9) * 8, backgroundColor: '#BFD9FF', opacity: 0.45, transform: [{ translateY: y }, { rotate: '12deg' }] }} />;
}

const FIREWORK = ['#F5C451', '#FF2882', '#04F5FF', '#C77DFF', '#00FF85'];
/** a firework: a ring of dots bursting out and fading */
function Burst({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useLoop(1400, i * 700 + rand(i, 81) * 600);
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.8, 0] });
  const size = height * (0.45 + rand(i, 82) * 0.25);
  const col = FIREWORK[i % FIREWORK.length];
  return (
    <Animated.View style={{ position: 'absolute', left: width * (0.15 + rand(i, 83) * 0.7) - size / 2, top: height * (0.1 + rand(i, 84) * 0.35) - size / 2, width: size, height: size, opacity, transform: [{ scale }] }}>
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2;
        return <View key={k} style={{ position: 'absolute', left: size / 2 + Math.cos(a) * size * 0.45 - 2, top: size / 2 + Math.sin(a) * size * 0.45 - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: col }} />;
      })}
    </Animated.View>
  );
}

/** a flare: a glowing ember rising in a plume of coloured smoke */
function Flare({ i, width, height, color }: { i: number; width: number; height: number; color: string }) {
  const t = useLoop(1600 + rand(i) * 900, rand(i, 61) * 1400);
  const x0 = width * (0.08 + rand(i, 62) * 0.84);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [x0, x0 + (rand(i, 63) - 0.5) * 40] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [height + 10, height * 0.15] });
  const opacity = t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.55, 0] });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] });
  const s = 16 + rand(i, 64) * 14;
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s / 2, backgroundColor: i % 3 === 0 ? '#FF4A3D' : color, opacity, transform: [{ translateX: x }, { translateY: y }, { scale }] }} />;
}

/** a floodlight beam sweeping across */
function Sweep({ width, height, reduced }: { width: number; height: number; reduced: boolean }) {
  const id = useSvgId();
  const t = useLoop(3200, 600, reduced);
  const rot = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-35deg', '35deg', '-35deg'] });
  if (reduced) return null;
  const bw = width * 0.5;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - bw / 2, top: -height * 0.2, width: bw, height: height * 1.6, transform: [{ translateY: -height * 0.6 }, { rotate: rot }, { translateY: height * 0.6 }] }}>
      <Svg width={bw} height={height * 1.6}>
        <Defs>
          <LinearGradient id={`sw${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.32} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Polygon points={`${bw * 0.45},0 ${bw * 0.55},0 ${bw},${height * 1.6} 0,${height * 1.6}`} fill={`url(#sw${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** ticker tape: strips of paper fluttering down */
function Tape({ i, width, height, colors }: { i: number; width: number; height: number; colors: string[] }) {
  const t = useLoop(1500 + rand(i) * 1200, rand(i, 71) * 1500);
  const x0 = rand(i, 72) * width;
  const x = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [x0, x0 + 14, x0 - 6] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [-14, height + 14] });
  const rot = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(rand(i, 73) > 0.5 ? 1 : -1) * 540}deg`] });
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 4, height: 9, backgroundColor: colors[i % colors.length], transform: [{ translateX: x }, { translateY: y }, { rotate: rot }] }} />;
}

export function CardEffect({ look, width, height }: { look: Look; width: number; height: number }) {
  const reduced = useReducedMotion();
  const k = look.effect.key;
  const items = useMemo(() => Array.from({ length: k === 'rain' ? 22 : k === 'confetti' ? 26 : k === 'fireworks' ? 3 : k === 'flares' ? 9 : 0 }, (_, i) => i), [k]);
  if (k === 'none') return null;
  const tape = [look.kit.accent, look.kit.colors[0], '#FFFFFF', c.gold];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {k === 'shimmer' ? <Shimmer width={width} height={height} reduced={reduced} /> : null}
      {k === 'sweep' ? <Sweep width={width} height={height} reduced={reduced} /> : null}
      {k === 'rain' && !reduced ? items.map((i) => <Drop key={i} i={i} width={width} height={height} reduced={reduced} />) : null}
      {k === 'flares' && !reduced ? items.map((i) => <Flare key={i} i={i} width={width} height={height} color={look.kit.accent} />) : null}
      {k === 'confetti' && !reduced ? items.map((i) => <Tape key={i} i={i} width={width} height={height} colors={tape} />) : null}
      {k === 'fireworks' && !reduced ? items.map((i) => <Burst key={i} i={i} width={width} height={height} />) : null}
    </View>
  );
}
