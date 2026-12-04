import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useCompetition, useGroup, useLeaderboard, useScoredFor } from '@/lib/data';
import { useComp } from '@/lib/compStore';
import { rpc } from '@/lib/api';
import { shareInvite } from '@/lib/invite';
import { seasonAwards } from '@/lib/social';
import { AwardsNightButton } from '@/components/AwardsNight';
import { Avatar, Button, Card, Empty, ErrorText, Input, Label, LoadError, Loading, P, Pill, Row, Screen, SectionHeader, Segmented, Strong } from '@/components/ui';
import { CompSwitch } from '@/components/Stadium';
import { LeagueTable } from '@/components/LeagueTable';
import { useConfirm } from '@/components/Confirm';
import { peek } from '@/components/CardPeek';
import { useAuth } from '@/providers/AuthProvider';
import { COMP_THEME, c, font, radius, space } from '@/theme/tokens';

type Range = 'matchday' | 'season';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isGlobal = id === 'global';
  const group = useGroup(id);
  const { userId } = useAuth();
  const [comp, setComp] = useComp();
  const competition = useCompetition(comp);
  const [range, setRange] = useState<Range>('season');
  const md = competition.data?.current_matchday ?? null;
  const board = useLeaderboard(comp, isGlobal ? null : id ?? null, range === 'matchday' ? md : null);
  // the awards always follow the season table, whichever view of the table is showing
  const seasonBoard = useLeaderboard(comp, isGlobal ? null : id ?? null, null);

  if (!isGlobal && group.isLoading) return <Loading />;
  if (!isGlobal && group.isError) return <LoadError error={group.error} onRetry={() => group.refetch()} />;
  const g = group.data?.group;
  const rows = board.data ?? [];

  return (
    <Screen>
      <Stack.Screen options={{ title: isGlobal ? 'Everyone' : g?.name ?? 'Group' }} />
      {!isGlobal && g ? <InviteCard name={g.name} code={g.invite_code} members={group.data!.members.length} /> : null}

      <View style={{ gap: space(3) }}>
        <SectionHeader title="The table" />
        <CompSwitch value={comp} onChange={setComp} />
        <Segmented<Range> value={range} onChange={setRange} options={[{ value: 'matchday', label: md ? `Matchday ${md}` : 'This matchday' }, { value: 'season', label: 'Season' }]} />
        {board.isLoading ? <Loading /> : rows.length === 0 ? (
          <Empty icon="podium-outline" title="No results yet" body="The table fills in as the results come in." />
        ) : (
          <LeagueTable rows={rows} me={userId} accent={COMP_THEME[comp].accent} />
        )}
        <ErrorText error={board.error} />
      </View>

      {!isGlobal && g && competition.data ? <Awards groupId={g.id} groupName={g.name} settled={!!competition.data.season_settled_at} members={group.data!.members} comp={comp} season={competition.data.season} table={new Map((seasonBoard.data ?? []).map((r) => [r.user_id, r.points]))} /> : null}
      {!isGlobal && g ? <Members groupId={g.id} members={group.data!.members} /> : null}
    </Screen>
  );
}

const COMP_NAME = { PL: 'Premier League', CL: 'Champions League' } as const;
const seasonLabel = (y: number) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
const AWARD_COLOR: Record<string, string> = { champion: c.gold, golden_boot: c.push, draws: c.cyan, sharp: c.good, gung_ho: c.primary, spoon: c.bronze };

/** The group's season so far, in awards (ties share). Once the season is settled: awards night. */
function Awards({ groupId, groupName, settled, members, comp, season, table }: { groupId: string; groupName: string; settled: boolean; members: { user_id: string; profiles: { display_name: string } }[]; comp: 'PL' | 'CL'; season: number; table: Map<string, number> }) {
  const ids = members.map((m) => m.user_id);
  const scored = useScoredFor(ids, comp, season);
  const awards = useMemo(() => (scored.data ? seasonAwards(new Map([...scored.data].filter(([, r]) => r.length > 0)), table) : []), [scored.data, table]);
  const name = (u: string) => members.find((m) => m.user_id === u)?.profiles.display_name ?? '?';
  if (!awards.length) return null;
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title={settled ? `${COMP_NAME[comp]} ${seasonLabel(season)} awards` : 'Awards so far'} />
      {settled ? (
        <AwardsNightButton storageKey={`awards-night:${groupId}:${comp}:${season}`} heading={`${COMP_NAME[comp]} ${seasonLabel(season)} awards`} group={groupName}
          awards={awards.map((a) => ({ ...a, winners: a.winners.map(name), color: AWARD_COLOR[a.key] ?? c.gold }))} />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {awards.map((a) => (
          <View key={a.key} style={{ flexBasis: '48%', flexGrow: 1, backgroundColor: a.key === 'spoon' ? c.surface : c.goldSoft, borderRadius: radius.md, borderWidth: 1, borderColor: a.key === 'spoon' ? c.border : `${c.gold}66`, padding: space(3), gap: 4 }}>
            <Row gap={2}>
              <Ionicons name={a.icon as never} size={16} color={a.key === 'spoon' ? c.muted : c.gold} />
              <Strong style={{ fontSize: 14, flex: 1 }} numberOfLines={1}>{a.title}</Strong>
            </Row>
            <Text style={{ fontFamily: font.bodySemi, fontSize: 14, color: c.text }} numberOfLines={2}>{a.winners.map(name).join(' & ')}</Text>
            <P muted style={{ fontSize: 12 }}>{a.value} · {a.blurb}</P>
          </View>
        ))}
      </View>
    </View>
  );
}

function InviteCard({ name, code, members }: { name: string; code: string; members: number }) {
  return (
    <Card tone="primary" style={{ gap: space(3) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label color={c.primary}>{members} {members === 1 ? 'member' : 'members'}</Label>
        <Pill label="Invite code" icon="key-outline" color={c.muted} />
      </Row>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 38, letterSpacing: 8, color: c.text, textAlign: 'center' }} selectable>{code}</Text>
      <Button title="Invite friends" icon="share-outline" onPress={() => shareInvite(name, code)} />
    </Card>
  );
}

function Members({ groupId, members }: { groupId: string; members: { user_id: string; role: string; profiles: { display_name: string; username: string } }[] }) {
  const { userId } = useAuth();
  const ask = useConfirm();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const isHost = members.some((m) => m.user_id === userId && m.role === 'owner');
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['group', groupId] }), qc.invalidateQueries({ queryKey: ['groups'] })]);
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); await refresh(); } catch (e) { setError(e); }
  };

  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Members" />
      <Card style={{ padding: 0, gap: 0 }}>
        {members.map((m, i) => (
          <Row key={m.user_id} gap={3} style={{ paddingHorizontal: space(4), paddingVertical: space(3), borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
            <Pressable onPress={() => peek(m.user_id)} accessibilityRole="link" accessibilityLabel={`${m.profiles?.display_name}. Open profile`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
              <Avatar name={m.profiles?.display_name ?? '?'} size={32} highlight={m.user_id === userId} />
              <View style={{ flex: 1 }}>
                <Strong numberOfLines={1}>{m.profiles?.display_name}{m.role === 'owner' ? ' ★' : ''}</Strong>
                <P muted style={{ fontSize: 12 }}>@{m.profiles?.username}</P>
              </View>
            </Pressable>
            {isHost && m.user_id !== userId ? (
              <Row gap={3}>
                <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Make ${m.profiles?.display_name} host`} onPress={async () => {
                  if (await ask({ title: 'Hand over the group?', message: `${m.profiles?.display_name} becomes the host and you become a member.`, confirmLabel: 'Make host', icon: 'star-outline' })) run(() => rpc('make_host', { p_group: groupId, p_user: m.user_id }));
                }}><Ionicons name="star-outline" size={18} color={c.muted} /></Pressable>
                <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${m.profiles?.display_name}`} onPress={async () => {
                  if (await ask({ title: 'Remove from group?', message: `${m.profiles?.display_name} leaves the group. Their predictions stay theirs.`, confirmLabel: 'Remove', danger: true })) run(() => rpc('remove_member', { p_group: groupId, p_user: m.user_id }));
                }}><Ionicons name="person-remove-outline" size={18} color={c.bad} /></Pressable>
              </Row>
            ) : null}
          </Row>
        ))}
      </Card>

      {isHost ? (
        <Card style={{ gap: space(3) }}>
          <Label>Host tools</Label>
          <Input value={name} onChangeText={setName} placeholder="New group name" maxLength={40} />
          <Button small variant="secondary" title="Rename" disabled={!name.trim()} onPress={() => run(async () => { await rpc('rename_group', { p_group: groupId, p_name: name }); setName(''); })} />
          <Button small variant="secondary" icon="refresh" title="New invite code" onPress={async () => {
            if (await ask({ title: 'New invite code?', message: 'The old code and links stop working. Members stay in the group.', confirmLabel: 'Make a new code' })) run(() => rpc('reset_invite_code', { p_group: groupId }));
          }} />
          <Button small variant="danger" icon="trash-outline" title="Delete group" onPress={async () => {
            if (await ask({ title: 'Delete this group?', message: 'The group and its tables are gone for everyone. Everyone keeps their own predictions and points.', confirmLabel: 'Delete group', danger: true })) {
              run(async () => { await rpc('delete_group', { p_group: groupId }); router.replace('/groups'); });
            }
          }} />
        </Card>
      ) : null}

      <Button variant="ghost" title="Leave group" onPress={async () => {
        if (await ask({ title: 'Leave this group?', message: isHost ? 'You’re the host. The longest-standing member takes over.' : 'You can rejoin with the invite code any time.', confirmLabel: 'Leave', danger: true })) {
          run(async () => { await rpc('leave_group', { p_group: groupId }); router.replace('/groups'); });
        }
      }} />
      <ErrorText error={error} />
      <View style={{ height: space(2), borderRadius: radius.sm }} />
    </View>
  );
}
