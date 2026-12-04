import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { c, font } from '@/theme/tokens';

/**
 * The mark: a goal on a purple tile with the ball nestled in the top corner (top bins), the net
 * rippling round it. Original artwork — no league or club logos. Same drawing as the app icon
 * (assets/brand/mark.svg).
 */
export function Mark({ size = 32, tile = '#3D0A4F' }: { size?: number; tile?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect x={2} y={2} width={96} height={96} rx={22} fill={tile} />
      {/* net */}
      {[30, 42, 54, 66].map((x) => <Path key={x} d={`M${x} 34 L${x} 74`} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={2} />)}
      {[46, 58].map((y) => <Path key={y} d={`M20 ${y} L80 ${y}`} stroke="#FFFFFF" strokeOpacity={0.22} strokeWidth={2} />)}
      {/* ripples round the corner */}
      <Path d="M58 30 A 20 20 0 0 0 82 52" stroke="#00FF85" strokeOpacity={0.45} strokeWidth={3} fill="none" />
      <Path d="M48 30 A 30 30 0 0 0 82 62" stroke="#00FF85" strokeOpacity={0.2} strokeWidth={3} fill="none" />
      {/* posts and bar */}
      <Path d="M18 80 L18 28 L82 28 L82 80" stroke="#FFFFFF" strokeWidth={7} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {/* the ball, top bins */}
      <Circle cx={70} cy={40} r={9} fill="#00FF85" />
      <Circle cx={70} cy={40} r={3.6} fill="#14031C" />
    </Svg>
  );
}

/** LEAGUE OF MY OWN, "MY OWN" in electric green. */
export function Wordmark({ size = 22, mark = true }: { size?: number; mark?: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="League of My Own" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.4 }}>
      {mark ? <Mark size={size * 1.5} /> : null}
      <Text style={{ fontFamily: font.displayHeavy, fontSize: size, color: c.text, letterSpacing: 0.6 }} numberOfLines={1}>
        LEAGUE OF <Text style={{ color: c.primary }}>MY OWN</Text>
      </Text>
    </View>
  );
}

/** Whether this visit's intro has already played (so it plays once). */
export const visit = { played: false };

/**
 * The intro: LEAGUE OF… slides in, a beat, then MY OWN slams in from the right with a bounce,
 * like a late winner. Reduced motion: shown at once.
 */
export function WordmarkIntro({ size = 40, onDone, delay = 500 }: { size?: number; onDone?: () => void; delay?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (cancelled) return;
      if (reduce) { a.setValue(1); b.setValue(1); onDone?.(); return; }
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(a, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        Animated.delay(160),
        Animated.spring(b, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: false }),
      ]).start(() => onDone?.());
    });
    return () => { cancelled = true; };
  }, [a, b, onDone, delay]);
  const t = { fontFamily: font.displayHeavy, fontSize: size, lineHeight: size * 1.05, letterSpacing: 0.5, textAlign: 'center' as const };
  return (
    <View accessible accessibilityLabel="League of My Own" style={{ alignItems: 'center' }}>
      <Animated.Text style={[t, { color: c.text, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>LEAGUE OF</Animated.Text>
      <Animated.Text style={[t, { color: c.primary, fontSize: size * 1.25, lineHeight: size * 1.3, opacity: b, transform: [{ translateX: b.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) }, { scale: b.interpolate({ inputRange: [0, 1], outputRange: [1.6, 1] }) }] }]}>MY OWN</Animated.Text>
    </View>
  );
}
