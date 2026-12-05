/**
 * SEASON: the long game. Champions, top four, the drop, golden boot, most assists, golden glove,
 * most red cards (and the Champions League's own). Change your mind as often as you like until
 * the first kick-off on New Year's Day; then they're locked until May.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeButton } from '@/components/HomeButton';
import { Ionicons } from '@expo/vector-icons';
import { COMP_THEME, c, font, radius, space, themed, fg, shade, wash } from '@/theme/tokens';
import { useKeepScroll } from '@/lib/keepScroll';
import { useComp } from '@/lib/compStore';
import { useAllSeasonPicks, useClearSeasonPick, useCompTeams, useCompetition, useMySeasonPicks, usePickCategories, usePlayers, useSeasonResults, useSubmitSeasonPick, useTeams } from '@/lib/data';
import type { CompId, PickCategory, Player, SeasonPick, Team } from '@/lib/types';
import { CompBackdrop, CompSwitch } from '@/components/Stadium';
import { inkOn } from '@/components/MatchCard';
import { ErrorText, LoadError } from '@/components/ui';
import { countdownParts, useNow, when } from '@/lib/format';
import { useQueryClient } from '@tanstack/react-query';

export default function SeasonScreen() {
  const [comp, setComp] = useComp();
  const insets = useSafeAreaInsets();
  const keep = useKeepScroll();
  const theme = COMP_THEME[comp];
  const now = useNow(30_000);
  const qc = useQueryClient();
  const competition = useCompetition(comp);
  const cats = usePickCategories(comp);
  const mine = useMySeasonPicks(comp);
  const results = useSeasonResults(comp);
  const teams = useTeams();
  const submit = useSubmitSeasonPick(comp);
  const clear = useClearSeasonPick(comp);
  const lockAt = competition.data ? Date.parse(competition.data.picks_lock_at) : 0;
  const locked = !!lockAt && lockAt <= now;
  const everyone = useAllSeasonPicks(comp, locked);
  const [picking, setPicking] = useState<{ cat: PickCategory; slot: number } | null>(null);
  const needPlayers = (cats.data ?? []).some((x) => x.kind !== 'team');
  const players = usePlayers(comp, needPlayers);
  const playerMap = useMemo(() => new Map((players.data ?? []).map((p) => [p.id, p])), [players.data]);
  const [refreshing, setRefreshing] = useState(false);

  const slots = (cats.data ?? []).reduce((n, x) => n + x.slots, 0);
  const made = mine.data?.length ?? 0;
  const maxPts = (cats.data ?? []).reduce((n, x) => n + x.points * x.slots, 0);
  const earned = (cats.data ?? []).reduce((n, x) => {
    const r = results.data?.get(x.key);
    if (!r) return n;
    return n + (mine.data ?? []).filter((p) => p.category === x.key && r.answers.includes(p.choice)).length * x.points;
  }, 0);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg[1] }}>
      <CompBackdrop comp={comp} />
      <ScrollView
        {...keep}
        contentContainerStyle={{ paddingTop: insets.top + space(3), paddingBottom: space(16), paddingHorizontal: space(4), gap: space(4), maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await qc.invalidateQueries(); setRefreshing(false); }} tintColor="#FFFFFF" />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><HomeButton /><Text style={st.kicker}>SEASON {competition.data ? `${competition.data.season}/${String(competition.data.season + 1).slice(2)}` : ''}</Text></View>
        <Text style={st.title}>CALL THE SEASON</Text>
        <CompSwitch value={comp} onChange={setComp} />

        {cats.isError ? <LoadError error={cats.error} onRetry={() => cats.refetch()} /> : null}
        <ErrorText error={submit.error ?? clear.error} />

        {lockAt ? <LockBanner lockAt={lockAt} now={now} locked={locked} made={made} slots={slots} maxPts={maxPts} earned={earned} settled={(results.data?.size ?? 0) > 0} accent={theme.accent} /> : null}

        {(cats.data ?? []).map((cat) => (
          <CategoryCard
            key={cat.key}
            cat={cat}
            comp={comp}
            picks={(mine.data ?? []).filter((p) => p.category === cat.key)}
            answers={results.data?.get(cat.key)?.answers ?? null}
            everyone={(everyone.data ?? []).filter((p) => p.category === cat.key)}
            locked={locked}
            teams={teams.data}
            players={playerMap}
            onPick={(slot) => setPicking({ cat, slot })}
            onClear={(slot) => clear.mutate({ category: cat.key, slot })}
          />
        ))}
        <Text style={st.foot}>Ties count: if two players share the golden boot, both are right. Clean sheets and red cards are confirmed by the admin from the official stats at the end of the season.</Text>
      </ScrollView>

      {picking ? (
        <Picker
          comp={comp}
          cat={picking.cat}
          slot={picking.slot}
          taken={(mine.data ?? []).filter((p) => p.category === picking.cat.key && p.slot !== picking.slot).map((p) => p.choice)}
          current={(mine.data ?? []).find((p) => p.category === picking.cat.key && p.slot === picking.slot)?.choice ?? null}
          players={players.data ?? []}
          playersLoading={players.isLoading}
          teamsById={teams.data}
          onClose={() => setPicking(null)}
          onChoose={(choice) => { submit.mutate({ category: picking.cat.key, slot: picking.slot, choice }); setPicking(null); }}
        />
      ) : null}
    </View>
  );
}

function LockBanner({ lockAt, now, locked, made, slots, maxPts, earned, settled, accent }: { lockAt: number; now: number; locked: boolean; made: number; slots: number; maxPts: number; earned: number; settled: boolean; accent: string }) {
  const parts = countdownParts(new Date(lockAt).toISOString(), now);
  return (
    <View style={st.banner}>
      {locked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="lock-closed" size={22} color={c.gold} />
          <View style={{ flex: 1 }}>
            <Text style={st.bannerTitle}>{settled ? `${earned} POINTS FROM YOUR SEASON CALLS` : 'LOCKED IN'}</Text>
            <Text style={st.bannerBody}>{settled ? `Out of a possible ${maxPts}.` : `Locked ${when(new Date(lockAt).toISOString())}. Settled when the season ends.`}</Text>
          </View>
        </View>
      ) : (
        <>
          <Text style={st.bannerLabel}>LOCKS AT THE FIRST KICK-OFF ON NEW YEAR’S DAY</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {parts.map(([label, v]) => (
              <View key={label} style={st.cd}>
                <Text style={[st.cdNum, { color: accent }]}>{String(v).padStart(2, '0')}</Text>
                <Text style={st.cdLabel}>{label.toUpperCase()}</Text>
              </View>
            ))}
          </View>
          <View style={st.track}><View style={[st.fill, { width: `${slots ? (made / slots) * 100 : 0}%`, backgroundColor: accent }]} /></View>
          <Text style={st.bannerBody}>{made} of {slots} made · up to {maxPts} points on the table. Change them as often as you like until the lock.</Text>
        </>
      )}
    </View>
  );
}

function CategoryCard({ cat, comp, picks, answers, everyone, locked, teams, players, onPick, onClear }: {
  cat: PickCategory; comp: CompId; picks: SeasonPick[]; answers: number[] | null; everyone: SeasonPick[]; locked: boolean;
  teams?: Map<number, Team>; players: Map<number, Player>; onPick: (slot: number) => void; onClear: (slot: number) => void;
}) {
  const icon = ({ champion: 'trophy', top_four: 'podium', relegated: 'trending-down', top_scorer: 'football', top_assists: 'git-network', golden_glove: 'hand-left', most_reds: 'square', finalists: 'star' } as Record<string, string>)[cat.key] ?? 'help';
  const popular = useMemo(() => {
    if (!locked || !everyone.length) return [];
    const users = new Set(everyone.map((p) => p.user_id)).size;
    const count = new Map<number, number>();
    for (const p of everyone) count.set(p.choice, (count.get(p.choice) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, pct: Math.round((n / users) * 100) }));
  }, [everyone, locked]);
  const nameOf = (id: number) => (cat.kind === 'team' ? teams?.get(id)?.short_name : players.get(id)?.name) ?? '…';
  return (
    <View style={st.cat}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={[st.catIcon, cat.key === 'most_reds' && { backgroundColor: 'rgba(255,74,61,0.2)' }]}>
          <Ionicons name={icon as never} size={18} color={cat.key === 'most_reds' ? '#FF4A3D' : c.gold} />
        </View>
        <Text style={st.catTitle} numberOfLines={2}>{cat.label.toUpperCase()}</Text>
        <Text style={st.catPts}>+{cat.points}{cat.slots > 1 ? ' each' : ''}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Array.from({ length: cat.slots }, (_, i) => i + 1).map((slot) => {
          const p = picks.find((x) => x.slot === slot);
          const right = answers && p ? answers.includes(p.choice) : null;
          return (
            <Slot
              key={slot}
              half={cat.slots > 1}
              label={cat.slots > 1 ? (cat.key === 'top_four' ? `${slot}` : `${slot}`) : null}
              team={cat.kind === 'team' && p ? teams?.get(p.choice) : undefined}
              player={cat.kind !== 'team' && p ? players.get(p.choice) : undefined}
              playerTeam={cat.kind !== 'team' && p ? teams?.get(players.get(p.choice)?.team_id ?? -1) : undefined}
              empty={!p}
              locked={locked}
              right={right}
              onPress={() => onPick(slot)}
              onClear={p ? () => onClear(slot) : undefined}
            />
          );
        })}
      </View>
      {answers ? (
        <Text style={st.answer}>The answer: {answers.map(nameOf).join(', ') || '-'}</Text>
      ) : popular.length ? (
        <Text style={st.answer}>Most picked: {popular.map((x) => `${nameOf(x.id)} ${x.pct}%`).join(' · ')}</Text>
      ) : null}
      {comp === 'CL' && cat.key === 'finalists' && !locked ? <Text style={st.hint}>Pick the two clubs you think make the final.</Text> : null}
    </View>
  );
}

function Slot({ label, team, player, playerTeam, empty, locked, right, half, onPress, onClear }: {
  label: string | null; team?: Team; player?: Player; playerTeam?: Team; empty: boolean; locked: boolean; right: boolean | null; half: boolean;
  onPress: () => void; onClear?: () => void;
}) {
  const bg = team?.primary_color ?? playerTeam?.primary_color ?? null;
  const ink = bg ? inkOn(bg) : fg();
  const pop = useRef(new Animated.Value(1)).current;
  const key = team?.id ?? player?.id ?? 0;
  useEffect(() => {
    if (!key) return;
    pop.setValue(0.85);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 14 }).start();
  }, [key, pop]);
  return (
    <Animated.View style={{ flexBasis: half ? '47%' : '100%', flexGrow: 1, transform: [{ scale: pop }] }}>
      <Pressable
        onPress={onPress}
        disabled={locked}
        accessibilityRole="button"
        accessibilityLabel={empty ? 'Make a pick' : `${team?.name ?? player?.name}${locked ? '' : ', tap to change'}`}
        style={({ pressed }) => [st.slot, empty ? st.slotEmpty : { backgroundColor: bg ?? c.raised, borderColor: right === true ? c.primary : right === false ? 'rgba(255,107,107,0.8)' : wash(0.25) }, pressed && { opacity: 0.85 }]}
      >
        {label ? <Text style={[st.slotNum, { color: empty ? fg(0.5) : ink }]}>{label}</Text> : null}
        {empty ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Ionicons name={locked ? 'remove' : 'add-circle'} size={18} color={fg(0.7)} />
            <Text style={st.slotEmptyText}>{locked ? 'No pick' : 'Pick'}</Text>
          </View>
        ) : (
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[st.slotName, { color: ink }]} numberOfLines={1}>{team?.short_name ?? player?.name}</Text>
            {player ? <Text style={[st.slotSub, { color: ink }]} numberOfLines={1}>{playerTeam?.short_name ?? ''}</Text> : null}
          </View>
        )}
        {right === true ? <Ionicons name="checkmark-circle" size={18} color={c.primary} /> : right === false ? <Ionicons name="close-circle" size={18} color={c.bad} /> : null}
        {onClear && !locked ? (
          <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Remove pick">
            <Ionicons name="close" size={16} color={ink} style={{ opacity: 0.75 }} />
          </Pressable>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

/** A bottom sheet with search: clubs as colour tiles, players as a fast scrolling list. */
function Picker({ comp, cat, slot, taken, current, players, playersLoading, teamsById, onClose, onChoose }: {
  comp: CompId; cat: PickCategory; slot: number; taken: number[]; current: number | null; players: Player[]; playersLoading: boolean;
  teamsById?: Map<number, Team>; onClose: () => void; onChoose: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [find, setFind] = useState('');
  const teams = useCompTeams(comp);
  const term = find.trim().toLowerCase();
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 4 }).start();
  }, [slide]);
  const list = useMemo(() => {
    if (cat.kind === 'team') return teams.data.filter((t) => !term || `${t.name} ${t.short_name} ${t.tla ?? ''}`.toLowerCase().includes(term));
    const pos = cat.kind === 'keeper' ? ['Goalkeeper'] : ['Offence', 'Midfield', 'Defence'];
    const order = (p: Player) => pos.indexOf(p.position ?? '');
    return players
      .filter((p) => pos.includes(p.position ?? '') && (!term || `${p.name} ${teamsById?.get(p.team_id ?? -1)?.short_name ?? ''}`.toLowerCase().includes(term)))
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
  }, [cat.kind, teams.data, players, term, teamsById]);
  const title = `${cat.label}${cat.slots > 1 ? ` · ${slot}` : ''}`;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={st.scrim} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View style={[st.sheet, { paddingBottom: insets.bottom + space(3), transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }] }]}>
        <View style={st.grab} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={st.sheetTitle} numberOfLines={1}>{title.toUpperCase()}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={22} color={c.text} /></Pressable>
        </View>
        <View style={st.search}>
          <Ionicons name="search" size={16} color={c.muted} />
          <TextInput value={find} onChangeText={setFind} placeholder={cat.kind === 'team' ? 'Search clubs' : 'Search players or clubs'} placeholderTextColor={c.faint} style={st.searchInput} autoCorrect={false} />
        </View>
        {cat.kind !== 'team' && playersLoading ? <Text style={st.hint}>Loading squads…</Text> : null}
        <FlatList
          data={list as (Team | Player)[]}
          keyExtractor={(x) => String(x.id)}
          numColumns={cat.kind === 'team' ? 2 : 1}
          key={cat.kind === 'team' ? 'grid' : 'list'}
          columnWrapperStyle={cat.kind === 'team' ? { gap: 8 } : undefined}
          contentContainerStyle={{ gap: 8, paddingBottom: space(4) }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          windowSize={7}
          style={{ flexGrow: 0 }}
          ListEmptyComponent={<Text style={st.hint}>Nothing matches “{find}”.</Text>}
          renderItem={({ item }) => {
            const isTeam = cat.kind === 'team';
            const t = isTeam ? (item as Team) : teamsById?.get((item as Player).team_id ?? -1);
            const used = taken.includes(item.id);
            const on = current === item.id;
            const bg = t?.primary_color ?? c.raised;
            const ink = inkOn(bg);
            return isTeam ? (
              <Pressable onPress={() => onChoose(item.id)} style={({ pressed }) => [st.teamTile, { backgroundColor: bg, borderColor: on ? c.primary : 'transparent', opacity: pressed ? 0.85 : 1 }]} accessibilityLabel={(item as Team).name}>
                <View style={[st.teamStripe, { backgroundColor: t?.secondary_color ?? '#fff' }]} />
                <Text style={[st.teamTileText, { color: ink }]} numberOfLines={1}>{(item as Team).short_name}</Text>
                {used ? <Text style={[st.usedText, { color: ink }]}>picked · swap</Text> : null}
              </Pressable>
            ) : (
              <Pressable onPress={() => onChoose(item.id)} style={({ pressed }) => [st.playerRow, on && { borderColor: c.primary }, pressed && { backgroundColor: c.raised }]} accessibilityLabel={(item as Player).name}>
                <View style={[st.playerBar, { backgroundColor: bg }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.playerName} numberOfLines={1}>{(item as Player).name}</Text>
                  <Text style={st.playerSub} numberOfLines={1}>{t?.short_name ?? ''} · {(item as Player).position === 'Offence' ? 'Forward' : (item as Player).position}</Text>
                </View>
                {used ? <Text style={st.usedTextDark}>picked</Text> : on ? <Ionicons name="checkmark-circle" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          }}
        />
      </Animated.View>
    </Modal>
  );
}

const st = themed(() => StyleSheet.create({
  kicker: { fontFamily: font.mono, fontSize: 11, letterSpacing: 1.6, color: fg(0.7) },
  title: { fontFamily: font.displayHeavy, fontSize: 36, lineHeight: 38, color: fg(), marginTop: -space(3) },
  banner: { backgroundColor: shade(0.34), borderRadius: radius.lg, padding: space(4), gap: space(3), borderWidth: 1, borderColor: 'rgba(245,196,81,0.35)' },
  bannerLabel: { fontFamily: font.mono, fontSize: 10.5, letterSpacing: 1, color: c.gold },
  bannerTitle: { fontFamily: font.displayHeavy, fontSize: 18, color: fg() },
  bannerBody: { fontFamily: font.body, fontSize: 13, color: fg(0.78) },
  cd: { flex: 1, backgroundColor: shade(0.35), borderRadius: radius.md, paddingVertical: 8, alignItems: 'center' },
  cdNum: { fontFamily: font.mono, fontSize: 28 },
  cdLabel: { fontFamily: font.mono, fontSize: 9.5, color: fg(0.6), letterSpacing: 1 },
  track: { height: 6, borderRadius: 3, backgroundColor: wash(0.12), overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  cat: { backgroundColor: shade(0.3), borderRadius: radius.lg, padding: space(3.5), gap: space(3), borderWidth: 1, borderColor: wash(0.1) },
  catIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(245,196,81,0.16)', alignItems: 'center', justifyContent: 'center' },
  catTitle: { flex: 1, fontFamily: font.displayHeavy, fontSize: 17, color: fg() },
  catPts: { fontFamily: font.mono, fontSize: 13, color: c.gold },
  slot: { minHeight: 50, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotEmpty: { borderStyle: 'dashed', borderColor: wash(0.3), backgroundColor: wash(0.04) },
  slotEmptyText: { fontFamily: font.bodySemi, fontSize: 14, color: fg(0.75) },
  slotNum: { fontFamily: font.mono, fontSize: 13, width: 14 },
  slotName: { fontFamily: font.displayHeavy, fontSize: 15, textTransform: 'uppercase' },
  slotSub: { fontFamily: font.bodySemi, fontSize: 11.5, opacity: 0.85 },
  answer: { fontFamily: font.bodySemi, fontSize: 12.5, color: fg(0.75) },
  hint: { fontFamily: font.body, fontSize: 13, color: c.muted, textAlign: 'center', padding: space(2) },
  foot: { fontFamily: font.body, fontSize: 12, color: fg(0.6), textAlign: 'center', paddingHorizontal: space(2) },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '86%', backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space(4), gap: space(3), maxWidth: 640, width: '100%', alignSelf: 'center' },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong },
  sheetTitle: { flex: 1, fontFamily: font.displayHeavy, fontSize: 20, color: c.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, borderWidth: 1, borderColor: c.border },
  searchInput: { flex: 1, color: c.text, fontFamily: font.body, fontSize: 16, paddingVertical: 10 },
  teamTile: { flex: 1, minHeight: 56, borderRadius: radius.md, padding: 10, justifyContent: 'center', overflow: 'hidden', borderWidth: 2 },
  teamStripe: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 10 },
  teamTileText: { fontFamily: font.displayHeavy, fontSize: 15, textTransform: 'uppercase', paddingRight: 12 },
  usedText: { fontFamily: font.mono, fontSize: 9.5, opacity: 0.8 },
  usedTextDark: { fontFamily: font.mono, fontSize: 10, color: c.muted },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border },
  playerBar: { width: 6, alignSelf: 'stretch', borderRadius: 3 },
  playerName: { fontFamily: font.bodySemi, fontSize: 15, color: c.text },
  playerSub: { fontFamily: font.body, fontSize: 12, color: c.muted },
}));
