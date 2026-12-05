/**
 * TABLES: where you stand. Everyone, just your friends, or one of your groups; the whole season or
 * a single matchday. Plus your groups, and making or joining one.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeButton } from '@/components/HomeButton';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useCompetition, useFriendships, useLeaderboard, useMyGroups } from '@/lib/data';
import { useComp } from '@/lib/compStore';
import { rpc } from '@/lib/api';
import { Button, ErrorText, Input } from '@/components/ui';
import { CompBackdrop, CompSwitch } from '@/components/Stadium';
import { LeagueTable } from '@/components/LeagueTable';
import type { Group } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { COMP_THEME, c, font, radius, space, themed, fg, shade, wash } from '@/theme/tokens';
import { useKeepScroll } from '@/lib/keepScroll';

type Who = 'everyone' | 'friends' | string;

export default function Tables() {
  const [comp, setComp] = useComp();
  const theme = COMP_THEME[comp];
  const insets = useSafeAreaInsets();
  const keep = useKeepScroll();
  const { userId } = useAuth();
  const groups = useMyGroups();
  const friends = useFriendships();
  const competition = useCompetition(comp);
  const qc = useQueryClient();
  const [who, setWho] = useState<Who>('everyone');
  const [range, setRange] = useState<'season' | 'matchday'>('season');
  const md = competition.data?.current_matchday ?? null;
  const groupId = who !== 'everyone' && who !== 'friends' ? who : null;
  const board = useLeaderboard(comp, groupId, range === 'matchday' ? md : null);
  const rows = useMemo(() => {
    const all = board.data ?? [];
    if (who !== 'friends') return all;
    const keep = new Set([...(friends.data?.friends ?? []), userId]);
    return all.filter((r) => keep.has(r.user_id));
  }, [board.data, who, friends.data, userId]);
  const myPos = rows.findIndex((r) => r.user_id === userId);
  const [refreshing, setRefreshing] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg[1] }}>
      <CompBackdrop comp={comp} />
      <ScrollView
        {...keep}
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingBottom: space(16), paddingHorizontal: space(4), gap: space(4), maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await qc.invalidateQueries(); setRefreshing(false); }} tintColor="#FFFFFF" />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><HomeButton /><Text style={st.title}>TABLES</Text></View>
        <CompSwitch value={comp} onChange={setComp} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Filter label="Everyone" icon="globe-outline" on={who === 'everyone'} onPress={() => setWho('everyone')} accent={theme.accent} />
          <Filter label="Friends" icon="people-outline" on={who === 'friends'} onPress={() => setWho('friends')} accent={theme.accent} />
          {(groups.data ?? []).map((g) => <Filter key={g.id} label={g.name} icon="shield-outline" on={who === g.id} onPress={() => setWho(g.id)} accent={theme.accent} />)}
        </ScrollView>

        <View style={st.range} accessibilityRole="tablist">
          {(['season', 'matchday'] as const).map((r) => (
            <Pressable key={r} onPress={() => setRange(r)} style={[st.rangeItem, range === r && { backgroundColor: wash(0.14) }]} accessibilityRole="tab" accessibilityState={{ selected: range === r }}>
              <Text style={[st.rangeText, range === r && { color: fg() }]}>{r === 'season' ? 'SEASON' : md ? `MATCHDAY ${md}` : 'THIS MATCHDAY'}</Text>
            </Pressable>
          ))}
        </View>

        {myPos >= 0 && rows.length > 1 ? (
          <View style={[st.me, { borderColor: theme.accent }]}>
            <Text style={[st.meBig, { color: theme.accent }]}>{myPos + 1}<Text style={st.meOf}> / {rows.length}</Text></Text>
            <Text style={st.meBody}>{(() => { if (myPos === 0) return 'Top of the league. Don’t bottle it.'; const gap = rows[myPos - 1].points - rows[myPos].points; return gap === 0 ? `Level on points with ${rows[myPos - 1].display_name}.` : `${gap} pt${gap === 1 ? '' : 's'} behind ${rows[myPos - 1].display_name}.`; })()}</Text>
          </View>
        ) : null}

        {board.isError ? <ErrorText error={board.error} /> : null}
        {rows.length ? (
          <LeagueTable rows={rows} me={userId} accent={theme.accent} />
        ) : board.isLoading ? null : (
          <View style={st.empty}>
            <Ionicons name="podium-outline" size={26} color={fg()} />
            <Text style={st.emptyTitle}>{who === 'friends' ? 'No friends here yet' : 'Nobody on the board yet'}</Text>
            <Text style={st.emptyBody}>{who === 'friends' ? 'Add friends and see how you stack up.' : 'The table fills in as the results come in.'}</Text>
            {who === 'friends' ? <Button small title="Find friends" icon="person-add-outline" onPress={() => router.push('/friends')} /> : null}
          </View>
        )}
        {groupId ? <Button variant="secondary" icon="shield-outline" title="Open group" onPress={() => router.push(`/group/${groupId}`)} /> : null}

        <YourGroups />
      </ScrollView>
    </View>
  );
}

function Filter({ label, icon, on, onPress, accent }: { label: string; icon: string; on: boolean; onPress: () => void; accent: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[st.filter, on && { backgroundColor: accent, borderColor: accent }]}>
      <Ionicons name={icon as never} size={14} color={on ? c.onPrimary : fg()} />
      <Text style={[st.filterText, on && { color: c.onPrimary }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function YourGroups() {
  const groups = useMyGroups();
  const fs = useFriendships();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const waiting = fs.data?.incoming.length ?? 0;

  async function run(kind: 'create' | 'join') {
    setBusy(kind); setError(null);
    try {
      const g = kind === 'create' ? await rpc<Group>('create_group', { p_name: name }) : await rpc<Group>('join_group', { p_code: code });
      setName(''); setCode('');
      await qc.invalidateQueries({ queryKey: ['groups'] });
      router.push(`/group/${g.id}`);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={{ gap: space(3), marginTop: space(2) }}>
      <Text style={st.section}>YOUR GROUPS</Text>
      <Pressable onPress={() => router.push('/friends')} style={st.listRow} accessibilityRole="button">
        <Ionicons name="people-circle-outline" size={26} color={c.primary} />
        <View style={{ flex: 1 }}>
          <Text style={st.rowTitle}>Friends</Text>
          <Text style={st.rowSub}>{waiting ? `${waiting} request${waiting > 1 ? 's' : ''} waiting` : fs.data?.friends.length ? `${fs.data.friends.length} friend${fs.data.friends.length > 1 ? 's' : ''}` : 'Find people and add them'}</Text>
        </View>
        {waiting ? <View style={st.badge}><Text style={st.badgeText}>{waiting}</Text></View> : <Ionicons name="chevron-forward" size={16} color={c.faint} />}
      </Pressable>
      {(groups.data ?? []).map((g) => (
        <Pressable key={g.id} onPress={() => router.push(`/group/${g.id}`)} style={st.listRow} accessibilityRole="button">
          <View style={st.shield}><Ionicons name="shield" size={18} color={c.gold} /></View>
          <View style={{ flex: 1 }}>
            <Text style={st.rowTitle} numberOfLines={1}>{g.name}</Text>
            <Text style={st.rowSub}>{g.members} {g.members === 1 ? 'member' : 'members'}{g.isHost ? ' · ★ You host' : ''}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={c.faint} />
        </Pressable>
      ))}
      <View style={st.box}>
        <Input label="Start a group" value={name} onChangeText={setName} placeholder="e.g. Sunday League Legends" maxLength={40} />
        <Button title="Create group" icon="add" onPress={() => run('create')} loading={busy === 'create'} disabled={!name.trim()} />
      </View>
      <View style={st.box}>
        <Input label="Have an invite code?" value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="ABC123" autoCapitalize="characters" maxLength={6} style={{ letterSpacing: 4, fontSize: 18 }} />
        <Button title="Join group" icon="enter-outline" variant="secondary" onPress={() => run('join')} loading={busy === 'join'} disabled={code.trim().length < 6} />
      </View>
      <ErrorText error={error} />
      <Text style={st.foot}>You predict once. Your scores count in every group you’re in.</Text>
    </View>
  );
}

const st = themed(() => StyleSheet.create({
  title: { fontFamily: font.displayHeavy, fontSize: 36, color: fg() },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: wash(0.22), backgroundColor: shade(0.25), maxWidth: 200 },
  filterText: { fontFamily: font.bodySemi, fontSize: 13, color: fg() },
  range: { flexDirection: 'row', backgroundColor: shade(0.3), borderRadius: radius.md, padding: 3 },
  rangeItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: radius.sm },
  rangeText: { fontFamily: font.mono, fontSize: 11.5, letterSpacing: 1, color: fg(0.6) },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space(3), borderRadius: radius.lg, borderWidth: 1, backgroundColor: shade(0.3) },
  meBig: { fontFamily: font.displayHeavy, fontSize: 30 },
  meOf: { fontSize: 16, color: fg(0.6) },
  meBody: { flex: 1, fontFamily: font.bodySemi, fontSize: 14, color: fg() },
  empty: { alignItems: 'center', gap: 8, padding: space(6), borderRadius: radius.lg, backgroundColor: shade(0.25) },
  emptyTitle: { fontFamily: font.displayHeavy, fontSize: 18, color: fg() },
  emptyBody: { fontFamily: font.body, fontSize: 14, color: fg(0.75), textAlign: 'center' },
  section: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 1.5, color: fg(0.8) },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: space(3), borderRadius: radius.lg, backgroundColor: shade(0.3), borderWidth: 1, borderColor: wash(0.08) },
  shield: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.goldSoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: font.bodySemi, fontSize: 15.5, color: fg() },
  rowSub: { fontFamily: font.body, fontSize: 12.5, color: fg(0.65) },
  badge: { backgroundColor: c.pushFill, borderRadius: 999, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { fontFamily: font.mono, fontSize: 12, color: '#fff' },
  box: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space(4), gap: space(3), borderWidth: 1, borderColor: c.border },
  foot: { fontFamily: font.body, fontSize: 12.5, color: fg(0.6), textAlign: 'center' },
}));
