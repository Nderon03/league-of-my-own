/**
 * Your club scores double: the card on Matchday that asks you to pick one (until you have), and
 * the one-time "new" pop-up that tells everyone about it.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { q } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useCompTeams } from '@/lib/data';
import { useMyClub } from '@/lib/bonuses';
import { useAuth } from '@/providers/AuthProvider';
import { Button, ErrorText } from './ui';
import { Walkthrough } from './Walkthrough';
import { c, font, radius, space } from '@/theme/tokens';

export const CLUB_RULE = 'Every one of their games scores double points. You never lose points for it, and you can switch once every 30 days.';
export const CLUB_NEWS_KEY = 'lomo-seen-club-news-v1';

/** Save the club you support (the server keeps the 30-day rule for which club counts). */
export function useSetClub() {
  const { userId, refreshProfile } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (team: number) => { await q(supabase.from('profiles').update({ fav_team: team }).eq('id', userId!)); },
    onSuccess: async () => {
      await refreshProfile();
      qc.invalidateQueries({ queryKey: ['my-club'] });
      qc.invalidateQueries({ queryKey: ['bonuses'] });
      qc.invalidateQueries({ queryKey: ['player', userId] });
    },
  });
}

/** On Matchday until you've picked a club: tap one, then confirm. */
export function PickYourClub() {
  const { profile } = useAuth();
  const club = useMyClub();
  const pl = useCompTeams('PL');
  const cl = useCompTeams('CL');
  const set = useSetClub();
  const [chosen, setChosen] = useState<number | null>(null);
  const teams = useMemo(() => {
    const seen = new Set<number>();
    return [...pl.data, ...cl.data].filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
  }, [pl.data, cl.data]);

  if (!profile || profile.fav_team != null || club.isLoading || club.data?.team_id != null || !teams.length) return null;
  const pick = teams.find((t) => t.id === chosen);

  return (
    <View style={{ gap: space(2), padding: space(3), borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.07)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
        <Ionicons name="heart" size={16} color={c.primary} />
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 17, color: '#FFFFFF', flex: 1 }}>PICK YOUR TEAM · ×2</Text>
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.8)' }}>{CLUB_RULE}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {teams.map((t) => {
          const on = chosen === t.id;
          return (
            <Pressable key={t.id} onPress={() => setChosen(on ? null : t.id)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t.name}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.25)', backgroundColor: on ? 'rgba(255,255,255,0.18)' : 'transparent' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.primary_color }} />
              <Text style={{ fontFamily: font.bodySemi, fontSize: 12.5, color: '#FFFFFF' }}>{t.short_name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {pick ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: 13.5, color: '#FFFFFF', flex: 1 }} numberOfLines={1}>Support {pick.short_name}?</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8} onPress={() => setChosen(null)} style={{ padding: 6 }}>
            <Ionicons name="close" size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
          <Button small variant="good" icon="checkmark" title="Confirm" loading={set.isPending} onPress={() => set.mutate(pick.id, { onSuccess: () => setChosen(null) })} />
        </View>
      ) : null}
      <ErrorText error={set.error} />
    </View>
  );
}

/** Tells everyone who already knows the app, once. New people hear it in the intro instead. */
export function ClubNews() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      Promise.all([AsyncStorage.getItem('lomo-seen-intro-v1'), AsyncStorage.getItem(CLUB_NEWS_KEY)])
        .then(([intro, news]) => live && setShow(!!intro && !news))
        .catch(() => {});
    }, 2600);
    return () => { live = false; clearTimeout(t); };
  }, []);
  if (!show) return null;
  return (
    <Walkthrough
      slides={[{ icon: 'heart', color: c.primary, title: 'New: your team scores double', body: `Pick the club you support on Matchday (or on your card in Me). ${CLUB_RULE}` }]}
      done="Got it"
      onClose={() => { setShow(false); AsyncStorage.setItem(CLUB_NEWS_KEY, '1').catch(() => {}); }}
    />
  );
}
