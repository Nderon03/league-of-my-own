/**
 * A player's profile, as everyone sees it: their card (kit, shirt, level border), where they are
 * in their career, the badges they chose to show off (only ones really earned), their numbers,
 * and how you've done against them, matchday by matchday. Worked out from settled results only.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCareer, useFriendAction, useFriendships, usePlayerProfile, useTeams } from '@/lib/data';
import { lookFor } from '@/lib/cosmetics';
import { badgesFor } from '@/lib/badges';
import { occasionsFor } from '@/lib/occasions';
import { headToHead, matchPoints, matchdayKey } from '@/lib/progress';
import { FlipCard } from '@/components/FlipCard';
import { CareerTrack } from '@/components/Career';
import { Button, Card, Label, LoadError, Loading, Mono, P, Row, Screen, SectionHeader, Strong } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { c, font, radius, space } from '@/theme/tokens';

export default function PlayerProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const me = id === userId;
  const player = usePlayerProfile(id);
  const career = useCareer(id);
  const myCareer = useCareer(me ? undefined : userId ?? undefined);
  const theirs = career.rows;
  const info = career.info;
  const badges = useMemo(() => badgesFor(theirs), [theirs]);
  const teams = useTeams();
  const stats = useMemo(() => {
    const pts = theirs.map((r) => matchPoints(r.ph, r.pa, r.h, r.a));
    const days = new Set(theirs.map(matchdayKey));
    return {
      points: pts.reduce((n, p) => n + p, 0),
      exact: pts.filter((p) => p === 5).length,
      hit: pts.length ? `${Math.round((pts.filter((p) => p > 0).length / pts.length) * 100)}%` : '–',
      matchdays: days.size,
    };
  }, [theirs]);
  const h2h = me ? null : headToHead(myCareer.rows, theirs);
  const fs = useFriendships();
  const act = useFriendAction();
  const [width, setWidth] = useState(0);

  if (player.isLoading) return <Loading />;
  if (player.isError || !player.data) return <LoadError error={player.error} onRetry={() => player.refetch()} />;
  const d = player.data;
  // only badges they chose AND have really earned
  const shown = (d.showcase ?? []).map((k) => badges.find((b) => b.key === k)).filter((b): b is NonNullable<typeof b> => !!b && !!b.tier);
  // what everyone sees: their choices, with anything not yet unlocked shown as the default
  const look = lookFor(d, info.level, [...badges, ...occasionsFor(theirs)]);

  return (
    <Screen>
      <Stack.Screen options={{ title: me ? 'Your profile' : d.display_name }} />
      <View onLayout={(e) => setWidth(Math.min(560, e.nativeEvent.layout.width))} style={{ alignItems: 'center' }}>
        {width ? (
          <FlipCard width={width} name={d.display_name} username={d.username} look={look} info={info} streak={career.streak.current} badges={shown} favTeamName={look.favTeam ? teams.data?.get(look.favTeam)?.short_name : null} rows={theirs} />
        ) : null}
        <P faint style={{ fontSize: 12, marginTop: space(1.5) }}>Tap the card to turn it over</P>
      </View>
      {me ? <Button small variant="secondary" icon="color-palette-outline" title="Customise your card" onPress={() => router.push('/me')} /> : (() => {
        const f = fs.data;
        if (!f) return null;
        const busy = act.isPending;
        if (f.friends.includes(d.id)) return <Row gap={2} style={{ justifyContent: 'center' }}><Ionicons name="people" size={16} color={c.good} /><P style={{ color: c.good, fontSize: 13.5 }}>Friends</P><Pressable onPress={() => act.mutate({ action: 'remove', user: d.id })} hitSlop={8}><P faint style={{ fontSize: 12.5 }}>· Unfriend</P></Pressable></Row>;
        if (f.outgoing.includes(d.id)) return <Button small variant="secondary" icon="time-outline" title="Request sent · cancel" loading={busy} onPress={() => act.mutate({ action: 'remove', user: d.id })} />;
        if (f.incoming.includes(d.id)) return <Button small icon="person-add" title={`Accept ${d.display_name}’s request`} loading={busy} onPress={() => act.mutate({ action: 'accept', user: d.id })} />;
        return <Button small icon="person-add-outline" title="Add friend" loading={busy} onPress={() => act.mutate({ action: 'request', user: d.id })} />;
      })()}

      {shown.length ? (
        <Row gap={2} style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {shown.map((b) => (
            <View key={b.key} style={{ alignItems: 'center', gap: 4, width: 96, paddingVertical: space(2.5), borderRadius: radius.md, borderWidth: 1, borderColor: `${b.color}99`, backgroundColor: `${b.color}14` }}>
              <Ionicons name={b.icon as never} size={22} color={b.color} />
              <Strong style={{ fontSize: 12.5, textAlign: 'center' }} numberOfLines={1}>{b.name}</Strong>
              <Mono size={10} color={b.color}>{b.tier!.toUpperCase()}</Mono>
            </View>
          ))}
        </Row>
      ) : null}

      <Card><CareerTrack info={info} /></Card>

      <Row gap={2} style={{ flexWrap: 'wrap' }}>
        {([['Points', stats.points], ['Exact', stats.exact], ['Hit rate', stats.hit], ['Matchdays', stats.matchdays], ['In a row', career.streak.current ? `🔥${career.streak.current}` : '–'], ['Best run', career.streak.best || '–']] as const).map(([label, v]) => (
          <View key={label} style={{ flexGrow: 1, flexBasis: '30%', backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space(2.5), gap: 2 }}>
            <Label style={{ fontSize: 9.5 }}>{label}</Label>
            <Text style={{ fontFamily: font.mono, fontSize: 19, color: c.text }}>{v}</Text>
          </View>
        ))}
      </Row>

      {h2h ? (
        <View style={{ gap: space(3) }}>
          <SectionHeader title="Head to head" />
          <Card style={{ gap: space(2) }}>
            {h2h.matchdays ? (
              <>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ alignItems: 'flex-start' }}><Label>You</Label><Text style={{ fontFamily: font.displayHeavy, fontSize: 34, color: h2h.mine >= h2h.theirs ? c.good : c.text }}>{h2h.mine}</Text></View>
                  <Mono size={12} color={c.faint}>{h2h.tied ? `${h2h.tied} DRAWN` : 'MATCHDAYS WON'}</Mono>
                  <View style={{ alignItems: 'flex-end' }}><Label>{d.display_name}</Label><Text style={{ fontFamily: font.displayHeavy, fontSize: 34, color: h2h.theirs > h2h.mine ? c.push : c.text }}>{h2h.theirs}</Text></View>
                </Row>
                <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: c.borderStrong }}>
                  <View style={{ flex: h2h.mine, backgroundColor: c.good }} />
                  <View style={{ flex: h2h.tied }} />
                  <View style={{ flex: h2h.theirs, backgroundColor: c.push }} />
                </View>
                <P muted style={{ fontSize: 12.5 }}>Over the {h2h.matchdays} matchday{h2h.matchdays === 1 ? '' : 's'} you’ve both played, by points.</P>
              </>
            ) : <P muted style={{ fontSize: 13 }}>You haven’t played the same matchday yet. After the next one, it’s on.</P>}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
