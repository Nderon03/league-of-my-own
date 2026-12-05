/** Today's TOP BINS on Matchday: one tap to play, a tick once all ten shots are taken. */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTBToday } from '@/lib/topbins';
import { c, font, radius, space } from '@/theme/tokens';

export function TopBinsPromo() {
  const today = useTBToday();
  const shots = today.data?.shots ?? [];
  if (!shots.length) return null;
  const taken = shots.filter((s) => s.state === 'done');
  const pts = taken.reduce((n, s) => n + s.points, 0);
  const done = taken.length === shots.length;
  return (
    <Pressable onPress={() => router.push('/top-bins')} accessibilityRole="button"
      accessibilityLabel={done ? `Top Bins: done today, ${pts} points` : `Top Bins: ${taken.length} of ${shots.length} shots taken`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingHorizontal: space(3), paddingVertical: space(2.5), borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: pressed ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)' })}>
      <Ionicons name="flash" size={18} color={c.primary} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 15, color: '#FFFFFF', letterSpacing: 0.5 }}>TOP BINS</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12.5, color: 'rgba(255,255,255,0.8)' }} numberOfLines={1}>
          {done ? `Done today · ${pts} pts` : taken.length ? `${taken.length} of ${shots.length} shots · ${pts} pts so far` : `${shots.length} shots today. ${today.data?.players ?? 0} playing`}
        </Text>
      </View>
      {done ? <Ionicons name="checkmark-circle" size={22} color={c.good} /> : <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />}
    </Pressable>
  );
}
