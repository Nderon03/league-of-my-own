/**
 * Your career at a glance: a badge in your kit with your level's frame, and the level bar — split
 * into first half, second half and stoppage time, with the next level waiting at full time.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KitBadge } from './Art';
import type { Look } from '@/lib/cosmetics';
import { BORDER_COLOR, SECTORS, type LevelInfo } from '@/lib/progress';
import { c, font, radius, space, scheme } from '@/theme/tokens';

export function LevelAvatar({ name, info, streak = 0, size = 44, look }: { name: string; info: LevelInfo; streak?: number; size?: number; look: Pick<Look, 'kit' | 'design'> }) {
  const ring = info.border === 'none' ? 'rgba(255,255,255,0.18)' : BORDER_COLOR[info.border];
  return (
    <View style={{ width: size + 8, height: size + 8 }} accessibilityLabel={`Level ${info.level}, ${info.title}`}>
      <View style={{ width: size + 8, height: size + 8, borderRadius: (size + 8) / 2, borderWidth: 3, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
        <KitBadge name={name} kit={look.kit} design={look.design} size={size} />
      </View>
      <View style={{ position: 'absolute', left: -2, bottom: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: ring, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: c.bg }}>
        <Text style={{ fontFamily: font.mono, fontSize: 11, color: info.border === 'none' ? '#fff' : '#14031C' }}>{info.level}</Text>
      </View>
      {streak >= 2 ? (
        <View style={{ position: 'absolute', right: -4, top: -2, flexDirection: 'row', alignItems: 'center', gap: 1, backgroundColor: c.pushFill, borderRadius: radius.pill, paddingHorizontal: 4, paddingVertical: 1, borderWidth: 2, borderColor: c.bg }}>
          <Ionicons name="flame" size={10} color="#fff" />
          <Text style={{ fontFamily: font.mono, fontSize: 11, color: '#fff' }}>{streak}</Text>
        </View>
      ) : null}
    </View>
  );
}

const PHASES = ['1ST HALF', '2ND HALF', 'STOPPAGE'];

export function CareerTrack({ info }: { info: LevelInfo }) {
  const fill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fill, { toValue: info.progress, duration: 900, useNativeDriver: false }).start();
  }, [info.progress, fill]);
  const col = info.border === 'none' ? c.primary : BORDER_COLOR[info.border];
  return (
    <View style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.mono, fontSize: 11, color: c.muted, letterSpacing: 1 }}>LEVEL {info.level}{info.legendLaps ? ` · ★${info.legendLaps}` : ''}</Text>
          <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, lineHeight: 25, color: c.text }} numberOfLines={2}>{info.title.toUpperCase()}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: font.mono, fontSize: 15, color: scheme === 'light' ? c.text : col }}>{info.xp.toLocaleString()} XP</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, color: c.muted }}>{info.toNext.toLocaleString()} to {info.nextTitle}</Text>
        </View>
      </View>
      <View style={{ height: 12, borderRadius: 6, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
        <Animated.View style={{ height: 12, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), backgroundColor: col, borderRadius: 6 }} />
        {Array.from({ length: SECTORS - 1 }, (_, i) => <View key={i} style={{ position: 'absolute', top: 0, bottom: 0, left: `${((i + 1) / SECTORS) * 100}%`, width: 2, backgroundColor: c.bg }} />)}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {PHASES.map((p, i) => (
          <Text key={p} style={{ flex: 1, fontFamily: font.mono, fontSize: 11, letterSpacing: 0.8, color: i < info.sectors ? col : c.faint, textAlign: i === 0 ? 'left' : i === 2 ? 'right' : 'center' }}>{p}</Text>
        ))}
      </View>
    </View>
  );
}
