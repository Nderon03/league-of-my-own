import React, { useCallback, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { WordmarkIntro, visit } from './Logo';
import { GoalShot } from './Goal';
import { CompBackdrop } from './Stadium';
import { space } from '@/theme/tokens';

/**
 * Every visit opens with a shot: the ball curls into the top corner, the net ripples, and LEAGUE OF
 * MY OWN slams in. About two seconds, then it fades into the app (which loads behind it). Tap to skip.
 */
export function Splash() {
  const [gone, setGone] = useState(visit.played);
  const [shot, setShot] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const width = Math.min(300, useWindowDimensions().width - 64);
  const leave = useCallback(() => {
    visit.played = true;
    Animated.timing(fade, { toValue: 0, duration: 280, delay: 420, useNativeDriver: false }).start(() => setGone(true));
  }, [fade]);
  if (gone) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <CompBackdrop comp="PL" />
      <Pressable
        accessibilityLabel="League of My Own. Tap to skip"
        onPress={() => { visit.played = true; setGone(true); }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(2) }}
      >
        <GoalShot width={width} shot={shot} outcome="in" />
        <WordmarkIntro size={36} delay={150} onDone={() => setShot(1)} />
        <Delay ms={1500} onDone={leave} />
      </Pressable>
    </Animated.View>
  );
}

function Delay({ ms, onDone }: { ms: number; onDone: () => void }) {
  React.useEffect(() => {
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [ms, onDone]);
  return null;
}
