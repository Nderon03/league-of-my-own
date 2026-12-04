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

      {k === 'halftone'
        ? Array.from({ length: 12 }, (_, row) => Array.from({ length: 24 }, (_, i) => {
          // comic-book dots, biggest in the top-right corner and fading away
          const x = (i + (row % 2) * 0.5) * (W / 22);
          const y = row * (H / 11);
          const d = Math.hypot((W - x) / W, y / H);
          const rr = Math.max(0, 3.4 * (1 - d / 1.1));
          return rr > 0.3 ? <Circle key={`${row}-${i}`} cx={x} cy={y} r={rr} fill={acc} opacity={0.22} /> : null;
        }))
        : null}
      {k === 'sunburst' ? (
        <G opacity={0.12}>
          {Array.from({ length: 18 }, (_, i) => {
            // rays from behind the art, on the left
            const a0 = (i / 18) * Math.PI * 2;
            const a1 = a0 + Math.PI / 18;
            const cx = W * 0.24;
            const cy = H * 0.55;
            const R = W * 1.2;
            return <Polygon key={i} points={`${cx},${cy} ${cx + Math.cos(a0) * R},${cy + Math.sin(a0) * R} ${cx + Math.cos(a1) * R},${cy + Math.sin(a1) * R}`} fill={i % 2 ? acc : '#FFFFFF'} />;
          })}
        </G>
      ) : null}
      {k === 'stadium' ? (
        <G>
          {/* the bowl: tiers of seats, the roof edge and floodlights over a lit pitch */}
          <Path d={`M0 ${H * 0.46} Q${W / 2} ${H * 0.2} ${W} ${H * 0.46} L${W} ${H} L0 ${H} Z`} fill="#000000" opacity={0.28} />
          {[0.52, 0.6, 0.68].map((y, i) => <Path key={i} d={`M0 ${H * y} Q${W / 2} ${H * (y - 0.24)} ${W} ${H * y}`} stroke="#FFFFFF" strokeWidth={1} fill="none" opacity={0.14} />)}
          <Path d={`M0 ${H * 0.36} Q${W / 2} ${H * 0.08} ${W} ${H * 0.36}`} stroke={acc} strokeWidth={2.5} fill="none" opacity={0.45} />
          {Array.from({ length: 30 }, (_, i) => <Circle key={i} cx={(i / 29) * W} cy={H * 0.36 - Math.sin((i / 29) * Math.PI) * H * 0.14 + 3} r={1.2} fill="#FFFFFF" opacity={0.6} />)}
          <Path d={`M${W * 0.1} ${H} L${W * 0.3} ${H * 0.74} L${W * 0.7} ${H * 0.74} L${W * 0.9} ${H} Z`} fill="#3FAE5A" opacity={0.22} />
          <Path d={`M${W * 0.5} ${H * 0.74} L${W * 0.5} ${H}`} stroke="#FFFFFF" strokeWidth={1} opacity={0.3} />
          {[0.18, 0.82].map((x, i) => <Polygon key={`b${i}`} points={`${W * x - 8},${H * 0.12} ${W * x + 8},${H * 0.12} ${W * 0.5 + (x < 0.5 ? -W * 0.05 : W * 0.05)},${H * 0.9} ${W * 0.5 + (x < 0.5 ? -W * 0.2 : W * 0.2)},${H * 0.9}`} fill={`url(#beam${id})`} opacity={0.5} />)}
        </G>
      ) : null}

      {k === 'boxing_day' ? (
        <G>
          {/* fairy lights strung across the top, holly in the corner, a little snow */}
          {[0, 1].map((row) => {
            const y0 = H * (0.06 + row * 0.13);
            const sag = H * (0.16 + row * 0.05);
            const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { x: t * W, y: y0 + Math.sin(t * Math.PI) * sag }; });
            return (
              <G key={row}>
                <Path d={`M0 ${y0} Q${W / 2} ${y0 + sag * 2} ${W} ${y0}`} stroke="#0B3A1E" strokeWidth={1.4} fill="none" opacity={0.7} />
                {pts.slice(1, -1).map((p, i) => {
                  const col = ['#FF3B3B', '#FFD24A', '#3BD16F', '#4AB3FF', '#FF7AD9'][(i + row * 2) % 5];
                  return <G key={i}><Circle cx={p.x} cy={p.y + 3} r={6} fill={col} opacity={0.22} /><Circle cx={p.x} cy={p.y + 3} r={2.6} fill={col} /></G>;
                })}
              </G>
            );
          })}
          <G transform={`translate(${W - 34} ${H - 30})`} opacity={0.85}>
            <Path d="M0 0 C6 -10 14 -10 18 -2 C12 -4 8 2 10 8 C4 4 -2 6 0 0 Z" fill="#1E8A44" />
            <Path d="M0 0 C-6 -10 -14 -10 -18 -2 C-12 -4 -8 2 -10 8 C-4 4 2 6 0 0 Z" fill="#176B35" />
            <Circle cx={-3} cy={2} r={3.2} fill="#D7263D" /><Circle cx={3} cy={3} r={3.2} fill="#E23A4E" /><Circle cx={0} cy={-2} r={3.2} fill="#C81E33" />
          </G>
          {Array.from({ length: 26 }, (_, i) => <Circle key={`f${i}`} cx={rand(i, 91) * W} cy={H * 0.3 + rand(i, 92) * H * 0.7} r={0.8 + rand(i, 93) * 1.6} fill="#FFFFFF" opacity={0.35 + rand(i, 94) * 0.4} />)}
        </G>
      ) : null}
      {k === 'final_night' ? (
        <G>
          {/* a clear night sky, two searchlights crossing, silver streamers coming down */}
          <Rect x={0} y={0} width={W} height={H} fill="#020617" opacity={0.45} />
          {Array.from({ length: 60 }, (_, i) => <Circle key={i} cx={rand(i, 101) * W} cy={rand(i, 102) * H * 0.8} r={0.5 + rand(i, 103) * 1.3} fill="#FFFFFF" opacity={0.3 + rand(i, 104) * 0.6} />)}
          {[[0.15, 0.75], [0.85, 0.25]].map(([x0, x1], i) => <Polygon key={`l${i}`} points={`${W * x0 - 6},${H} ${W * x0 + 6},${H} ${W * x1 + W * 0.09},0 ${W * x1 - W * 0.09},0`} fill={`url(#beam${id})`} opacity={0.55} transform={`rotate(180 ${W / 2} ${H / 2})`} />)}
          {Array.from({ length: 14 }, (_, i) => {
            const x = rand(i, 111) * W, y = rand(i, 112) * H, r = rand(i, 113) * 60 - 30;
            return <Rect key={`s${i}`} x={x} y={y} width={3} height={11} rx={1} fill={i % 3 ? '#E6ECF5' : '#F5C451'} opacity={0.75} transform={`rotate(${r} ${x} ${y})`} />;
          })}
          <Polygon points={starPts(W * 0.82, H * 0.2, 9)} fill="#FFFFFF" opacity={0.9} />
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
/** midnight on New Year's Day: gold and silver */
const MIDNIGHT = ['#F5C451', '#FFFFFF', '#FFE08A', '#C6CFDC'];
function Burst({ i, width, height, colors = FIREWORK }: { i: number; width: number; height: number; colors?: string[] }) {
  const t = useLoop(1400, i * 700 + rand(i, 81) * 600);
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] });
  const opacity = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 0.8, 0] });
  const size = height * (0.45 + rand(i, 82) * 0.25);
  const col = colors[i % colors.length];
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
/** Snow game: soft flakes drifting down. */
function Flake({ i, width, height }: { i: number; width: number; height: number }) {
  const t = useLoop(5200 + rand(i, 91) * 4000, rand(i, 92) * 4000);
  const x0 = rand(i, 93) * width;
  const s = 2 + rand(i, 94) * 3;
  const x = t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [x0, x0 + 8, x0, x0 - 8, x0] });
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [-8, height + 8] });
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s, backgroundColor: '#FFFFFF', opacity: 0.75, transform: [{ translateX: x }, { translateY: y }] }} />;
}

/** Holographic: a rainbow sheen rolling across the card, like a foil sticker tilted in the light. */
function Holo({ width, height, reduced }: { width: number; height: number; reduced: boolean }) {
  const t = useLoop(4200, 600, reduced);
  const id = useSvgId();
  const w = width * 1.6;
  return (
    <Animated.View style={{ position: 'absolute', top: 0, left: 0, width: w, height, opacity: 0.32, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-w, width] }) }] }}>
      <Svg width={w} height={height}>
        <Defs>
          <LinearGradient id={`holo${id}`} x1="0" y1="0" x2="1" y2="0.35">
            {['#FF6EC7', '#FDE68A', '#86EFAC', '#67E8F9', '#A78BFA', '#FF6EC7'].map((col, i) => <Stop key={i} offset={`${0.1 + i * 0.16}`} stopColor={col} stopOpacity={i === 0 || i === 5 ? 0 : 0.9} />)}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={height} fill={`url(#holo${id})`} />
      </Svg>
    </Animated.View>
  );
}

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
  const items = useMemo(() => Array.from({ length: k === 'rain' ? 22 : k === 'snow' ? 26 : k === 'confetti' ? 26 : k === 'fireworks' ? 3 : k === 'new_year' ? 5 : k === 'flares' ? 9 : 0 }, (_, i) => i), [k]);
  if (k === 'none') return null;
  const tape = [look.kit.accent, look.kit.colors[0], '#FFFFFF', c.gold];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {k === 'shimmer' ? <Shimmer width={width} height={height} reduced={reduced} /> : null}
      {k === 'sweep' ? <Sweep width={width} height={height} reduced={reduced} /> : null}
      {k === 'holo' ? <Holo width={width} height={height} reduced={reduced} /> : null}
      {k === 'snow' && !reduced ? items.map((i) => <Flake key={i} i={i} width={width} height={height} />) : null}
      {k === 'rain' && !reduced ? items.map((i) => <Drop key={i} i={i} width={width} height={height} reduced={reduced} />) : null}
      {k === 'flares' && !reduced ? items.map((i) => <Flare key={i} i={i} width={width} height={height} color={look.kit.accent} />) : null}
      {k === 'confetti' && !reduced ? items.map((i) => <Tape key={i} i={i} width={width} height={height} colors={tape} />) : null}
      {k === 'fireworks' && !reduced ? items.map((i) => <Burst key={i} i={i} width={width} height={height} />) : null}
      {k === 'new_year' && !reduced ? items.map((i) => <Burst key={i} i={i} width={width} height={height} colors={MIDNIGHT} />) : null}
    </View>
  );
}
