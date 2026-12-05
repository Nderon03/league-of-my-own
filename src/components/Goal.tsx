/**
 * The goal: posts, crossbar and a diamond-mesh net, drawn in SVG. Shoot and the ball curls from
 * the penalty spot into the top corner, the net balloons and ripples, and the corner flashes —
 * TOP BINS. Or it smacks the crossbar, the frame shudders and the ball flies off into the night.
 * Used by the splash (small) and TOP BINS (big). Reduced motion: the ball just appears.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './CardFx';

const native = Platform.OS !== 'web';
export type ShotOutcome = 'in' | 'bar';

/** A football: white with a few dark panels. */
export function Ball({ size, spin }: { size: number; spin?: Animated.AnimatedInterpolation<string> }) {
  const pent = (cx: number, cy: number, s: number) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return `${cx + s * Math.cos(a)},${cy + s * Math.sin(a)}`;
    }).join(' ');
  return (
    <Animated.View style={{ width: size, height: size, transform: spin ? [{ rotate: spin }] : [] }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="ballshade" cx="35%" cy="30%" r="75%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.7" stopColor="#E9E6EE" />
            <Stop offset="1" stopColor="#9C94A8" />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={48} fill="url(#ballshade)" stroke="#1A0E22" strokeWidth={3} />
        <Path d={`M${pent(50, 50, 16).split(' ').join(' L')} Z`} fill="#1A0E22" />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
          const x = 50 + 40 * Math.cos(a);
          const y = 50 + 40 * Math.sin(a);
          return (
            <G key={i}>
              <Line x1={50 + 16 * Math.cos(a)} y1={50 + 16 * Math.sin(a)} x2={x} y2={y} stroke="#1A0E22" strokeWidth={2.5} />
              <Path d={`M${pent(x, y, 9).split(' ').join(' L')} Z`} fill="#1A0E22" opacity={0.9} />
            </G>
          );
        })}
      </Svg>
    </Animated.View>
  );
}

/**
 * `shot` — change it (1, 2, 3…) to take a shot; 0 means the ball sits on the spot.
 * `outcome` — where this shot goes.
 */
export function GoalShot({ width, shot, outcome, onDone, onArrive, accent = '#00FF85', net = 'rgba(255,255,255,0.55)' }: {
  width: number; shot: number; outcome: ShotOutcome; onDone?: () => void; /** the ball reaches the net or the bar */ onArrive?: () => void; accent?: string; net?: string;
}) {
  const reduced = useReducedMotion();
  const w = width;
  const goalH = w * 0.4;
  const pad = w * 0.06;
  const runUp = w * 0.3;
  const H = goalH + runUp;
  const ball0 = w * 0.13;
  const t = useRef(new Animated.Value(0)).current; // the flight
  const ripple = useRef(new Animated.Value(0)).current; // net ripple
  const shake = useRef(new Animated.Value(0)).current; // crossbar shudder
  const out = useRef(new Animated.Value(0)).current; // ball flying off after the bar

  useEffect(() => {
    t.setValue(0); ripple.setValue(0); shake.setValue(0); out.setValue(0);
    if (!shot) return;
    if (reduced) {
      t.setValue(1);
      if (outcome === 'in') ripple.setValue(0.6);
      onArrive?.();
      onDone?.();
      return;
    }
    const flight = Animated.timing(t, { toValue: 1, duration: 620, easing: Easing.out(Easing.quad), useNativeDriver: native });
    const after = outcome === 'in'
      ? Animated.timing(ripple, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: native })
      : Animated.parallel([
        Animated.sequence([0.9, -0.7, 0.5, -0.3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: native }))),
        Animated.timing(out, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      ]);
    const arrive = setTimeout(() => onArrive?.(), 600);
    Animated.sequence([flight, after]).start(() => onDone?.());
    return () => clearTimeout(arrive);
  }, [shot]); // eslint-disable-line react-hooks/exhaustive-deps

  // where the ball goes: the top-right corner (just inside), or the crossbar right of centre
  const start = { x: w * 0.5, y: goalH + runUp * 0.62 };
  const end = outcome === 'in' ? { x: w - pad - w * 0.07, y: pad + w * 0.06 } : { x: w * 0.66, y: pad };
  const mid = { x: start.x + (end.x - start.x) * 0.35 - w * 0.06, y: start.y - (start.y - end.y) * 0.75 }; // a bit of curl
  const x = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [start.x, mid.x, end.x] });
  const y = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [start.y, mid.y, end.y] });
  const s = t.interpolate({ inputRange: [0, 1], outputRange: [1, outcome === 'in' ? 0.42 : 0.5] });
  const spin = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] });
  // after the bar: up and away over the top
  const ox = out.interpolate({ inputRange: [0, 1], outputRange: [0, w * 0.22] });
  const oy = out.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -goalH * 0.45, -goalH * 0.2] });
  const os = out.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
  const oo = out.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });

  const cornerX = w - pad;
  const cornerY = pad;

  return (
    <View style={{ width: w, height: H }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* the frame and net, which shudder when the bar is hit */}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateY: shake.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }) }, { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-0.6deg', '0.6deg'] }) }] }}>
        <Svg width={w} height={goalH + 4}>
          <Defs>
            <Pattern id="mesh" width={w * 0.04} height={w * 0.04} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <Path d={`M0 0 L${w * 0.04} 0 M0 0 L0 ${w * 0.04}`} stroke={net} strokeWidth={0.8} />
            </Pattern>
            <RadialGradient id="goalglow" cx="50%" cy="20%" r="70%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.14} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {/* the back of the net, a little smaller and higher: depth */}
          <Rect x={pad + w * 0.035} y={pad + w * 0.02} width={w - 2 * pad - w * 0.07} height={goalH - pad - w * 0.05} fill="rgba(0,0,0,0.28)" />
          <Rect x={pad} y={pad} width={w - 2 * pad} height={goalH - pad} fill="url(#mesh)" />
          <Rect x={pad} y={pad} width={w - 2 * pad} height={goalH - pad} fill="url(#goalglow)" />
          {/* the side netting */}
          <Line x1={pad} y1={pad} x2={pad + w * 0.035} y2={pad + w * 0.02} stroke={net} strokeWidth={1} />
          <Line x1={w - pad} y1={pad} x2={w - pad - w * 0.035} y2={pad + w * 0.02} stroke={net} strokeWidth={1} />
          {/* posts and bar */}
          <Path d={`M${pad} ${goalH} L${pad} ${pad} L${w - pad} ${pad} L${w - pad} ${goalH}`} stroke="#FFFFFF" strokeWidth={Math.max(3, w * 0.018)} fill="none" strokeLinejoin="round" />
          {/* the goal line */}
          <Line x1={0} y1={goalH} x2={w} y2={goalH} stroke="rgba(255,255,255,0.5)" strokeWidth={2} />
        </Svg>
      </Animated.View>

      {/* ripples where it hit the net */}
      {[0, 1, 2].map((i) => {
        const size = w * (0.16 + i * 0.12);
        const r = ripple.interpolate({ inputRange: [0, 0.1 + i * 0.12, 1], outputRange: [0, 0.2, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute', left: cornerX - w * 0.08 - size / 2, top: cornerY + w * 0.07 - size / 2, width: size, height: size, borderRadius: size / 2,
              borderWidth: 2, borderColor: i === 0 ? accent : 'rgba(255,255,255,0.7)',
              opacity: ripple.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.9, 0] }),
              transform: [{ scale: r }],
            }}
          />
        );
      })}
      {/* the corner flash */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', left: cornerX - w * 0.2, top: cornerY - 2, width: w * 0.2, height: w * 0.16,
          backgroundColor: accent, borderTopRightRadius: 4,
          opacity: ripple.interpolate({ inputRange: [0, 0.08, 0.5], outputRange: [0, 0.4, 0], extrapolate: 'clamp' }),
        }}
      />

      {/* the ball */}
      <Animated.View
        style={{
          position: 'absolute', left: -ball0 / 2, top: -ball0 / 2,
          opacity: oo,
          transform: [{ translateX: Animated.add(x, ox) }, { translateY: Animated.add(y, oy) }, { scale: Animated.multiply(s, os) }],
        }}
      >
        <Ball size={ball0} spin={spin} />
      </Animated.View>
    </View>
  );
}
