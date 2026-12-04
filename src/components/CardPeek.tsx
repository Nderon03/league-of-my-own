/**
 * Card peek: tap anyone in a table and their card pops up right there (tilt it, see their look),
 * with a way through to their full profile. Mounted once at the root; `peek(id)` opens it.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Modal, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useCareer, usePlayerProfile, useTeams } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { badgesFor } from '@/lib/badges';
import { occasionsFor } from '@/lib/occasions';
import { PlayerCard } from './PlayerCard';
import { Button } from './ui';
import { c, font, space } from '@/theme/tokens';

let open: ((id: string) => void) | null = null;
/** show someone's card over the current screen (their profile page if the peek isn't mounted) */
export const peek = (id: string) => (open ? open(id) : router.push(`/player/${id}`));

export function CardPeekHost() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    open = setId;
    return () => { open = null; };
  }, []);
  return id ? <Peek id={id} onClose={() => setId(null)} /> : null;
}

function Peek({ id, onClose }: { id: string; onClose: () => void }) {
  const player = usePlayerProfile(id);
  const career = useCareer(id);
  const teams = useTeams();
  const { width } = useWindowDimensions();
  const cardW = Math.min(440, width - space(8));
  const earned = useMemo(() => [...badgesFor(career.rows), ...occasionsFor(career.rows)], [career.rows]);
  const pop = useRef(new Animated.Value(0)).current;
  const d = player.data;
  const ready = !!d && !career.isLoading;
  useEffect(() => {
    if (ready) Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [ready, pop]);
  const badges = d ? (d.showcase ?? []).map((k) => earned.find((b) => b.key === k)).filter((b): b is ReturnType<typeof badgesFor>[number] => !!b && 'name' in b && !!b.tier) : [];
  const look = d ? lookFor(d, career.info.level, earned) : null;
  const view = () => { onClose(); router.push(`/player/${id}`); };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(8,2,12,0.82)', alignItems: 'center', justifyContent: 'center', padding: space(4) }}>
        {ready && look ? (
          <Animated.View style={{ alignItems: 'center', gap: space(3), opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] }}>
            {/* taps on the card itself shouldn't close it (you can tilt it) */}
            <Pressable onPress={() => {}} accessible={false}>
              <PlayerCard width={cardW} name={d.display_name} username={d.username} look={look} info={career.info} streak={career.streak.current} badges={badges} favTeamName={look.favTeam ? teams.data?.get(look.favTeam)?.short_name : null} />
            </Pressable>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 13, letterSpacing: 1.5, color: c.gold }}>LEVEL {career.info.level} · {career.info.title.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', gap: space(2) }}>
              <Button title="View profile" icon="person-outline" onPress={view} />
              <Button title="Close" variant="secondary" onPress={onClose} />
            </View>
          </Animated.View>
        ) : player.isError ? (
          <Text style={{ color: c.muted, fontFamily: font.body }}>Couldn’t load their card. Tap to close.</Text>
        ) : (
          <ActivityIndicator color={c.gold} />
        )}
      </Pressable>
    </Modal>
  );
}
