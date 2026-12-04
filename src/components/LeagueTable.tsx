/**
 * A league table, like the one on the telly: position, player, played, exact scores and points.
 * The top four get the Champions League stripe and the bottom three the relegation red (once
 * there are enough of you for it to sting). Tap anyone to see their card.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { TableRow } from '@/lib/types';
import { useNames, useTiers } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { KitBadge } from './Art';
import { peek } from './CardPeek';
import { TierRing } from './TierRing';
import { c, font, radius } from '@/theme/tokens';

export function LeagueTable({ rows, me, accent = c.primary, compact }: { rows: TableRow[]; me: string | null; accent?: string; compact?: boolean }) {
  const names = useNames(rows.map((r) => r.user_id));
  const tiers = useTiers(rows.map((r) => r.user_id));
  const looks = new Map((names.data ?? []).map((p) => [p.id, lookFor(p, 1)]));
  const zones = rows.length >= 8;
  // equal points share a position (1, 2, 2, 4…)
  let lastPts = Number.NaN;
  let lastPos = 0;
  return (
    <View style={st.table} accessibilityRole="list">
      <View style={st.head}>
        <Text style={[st.h, { width: 28 }]}>#</Text>
        <Text style={[st.h, { flex: 1 }]}>PLAYER</Text>
        {!compact ? <Text style={[st.h, st.num]}>P</Text> : null}
        <Text style={[st.h, st.num]}>EX</Text>
        <Text style={[st.h, st.pts]}>PTS</Text>
      </View>
      {rows.map((r, i) => {
        const pos = r.points === lastPts ? lastPos : i + 1;
        lastPts = r.points;
        lastPos = pos;
        const mine = r.user_id === me;
        const look = looks.get(r.user_id) ?? lookFor(null, 1);
        const zone = zones && i < 4 ? '#3D8BFF' : zones && i >= rows.length - 3 ? '#FF4A3D' : 'transparent';
        return (
          <Pressable key={r.user_id} onPress={() => peek(r.user_id)} accessibilityRole="button" accessibilityLabel={`${pos}. ${r.display_name}, ${r.points} points`}
            style={({ pressed }) => [st.row, mine && { backgroundColor: `${accent}22` }, pressed && { opacity: 0.8 }]}>
            <View style={[st.zone, { backgroundColor: zone }]} />
            <Text style={[st.pos, pos === 1 && { color: c.gold }]}>{pos}</Text>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <TierRing tier={tiers.get(r.user_id)} size={26}><KitBadge name={r.display_name} kit={look.kit} design={look.design} size={26} /></TierRing>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[st.name, mine && { color: accent }]} numberOfLines={1}>{r.display_name}{pos === 1 && r.points > 0 ? ' ' : ''}{pos === 1 && r.points > 0 ? <Ionicons name="trophy" size={12} color={c.gold} /> : null}</Text>
                {!compact ? <Text style={st.user} numberOfLines={1}>@{r.username}</Text> : null}
              </View>
            </View>
            {!compact ? <Text style={st.num2}>{r.predicted}</Text> : null}
            <Text style={st.num2}>{r.exact}</Text>
            <Text style={[st.ptsVal, mine && { color: accent }]}>{r.points}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  table: { backgroundColor: 'rgba(0,0,0,0.32)', borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.06)' },
  h: { fontFamily: font.mono, fontSize: 10, letterSpacing: 1, color: 'rgba(255,255,255,0.55)' },
  num: { width: 30, textAlign: 'center' },
  pts: { width: 40, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  zone: { position: 'absolute', left: 0, top: 6, bottom: 6, width: 3, borderRadius: 2 },
  pos: { width: 28, fontFamily: font.mono, fontSize: 14, color: '#FFFFFF' },
  name: { fontFamily: font.bodySemi, fontSize: 14.5, color: '#FFFFFF' },
  user: { fontFamily: font.body, fontSize: 11.5, color: 'rgba(255,255,255,0.55)' },
  num2: { width: 30, textAlign: 'center', fontFamily: font.mono, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  ptsVal: { width: 40, textAlign: 'right', fontFamily: font.mono, fontSize: 16, color: '#FFFFFF' },
});
