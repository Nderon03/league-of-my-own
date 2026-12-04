/**
 * The gaffer's office (admins only): is the Autopilot running (and run it now), the season
 * answers — most of them settle themselves from the final table and the scorers list, but the
 * feed has no clean sheets or red cards, so those are set here — and, in the demo, a button to
 * play out a matchday.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { invoke, q, rpc } from '@/lib/api';
import { Button, Card, Empty, ErrorText, Label, Mono, P, Row, Screen, Segmented, SectionHeader, Strong, Tag } from '@/components/ui';
import { useConfirm } from '@/components/Confirm';
import { useAuth } from '@/providers/AuthProvider';
import { isDemo } from '@/lib/env';
import { when } from '@/lib/format';
import { useCompTeams, usePickCategories, usePlayers, useSeasonResults, useTeams } from '@/lib/data';
import type { CompId, PickCategory } from '@/lib/types';
import { c, font, radius, space } from '@/theme/tokens';

export default function Admin() {
  const { profile } = useAuth();
  if (!profile?.is_admin) return <Screen><Empty icon="lock-closed-outline" title="Admins only" /></Screen>;
  return (
    <Screen>
      {isDemo ? <DemoTools /> : null}
      <AutopilotHealth />
      <SeasonAnswers />
    </Screen>
  );
}

/** A log line without the long web addresses: "HTTP 429 for https://…" → "busy". */
function tidy(line: string): string {
  return line
    .replace(/\(?HTTP 429 for https?:\/\/\S+?\)?(?=\s|$)/g, 'feed busy, retrying next run')
    .replace(/HTTP (\d{3}) for https?:\/\/\S+/g, 'HTTP $1');
}

function AutopilotHealth() {
  const runs = useQuery({ queryKey: ['autopilot-runs'], queryFn: () => q<{ ran_at: string; ok: boolean; log: string[] }[]>(supabase.from('autopilot_runs').select('*').order('ran_at', { ascending: false }).limit(5)), refetchInterval: 60_000 });
  const qc = useQueryClient();
  const [full, setFull] = useState(false);
  const run = useMutation({ mutationFn: (force: boolean) => invoke<{ log: string[] }>('lomo-autopilot', { force }), onSettled: () => qc.invalidateQueries() });
  const last = runs.data?.[0];
  const stale = !last || Date.now() - Date.parse(last.ran_at) > 40 * 60_000;
  const lines = (run.data?.log ?? last?.log ?? []).map(tidy);
  const shown = full ? lines : lines.slice(-5);
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Autopilot" action={<Tag label={stale ? 'Not running' : last!.ok ? 'Running' : 'Last run failed'} color={stale || !last!.ok ? c.bad : c.good} />} />
      <Card style={{ gap: space(2) }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Mono size={12} color={c.faint}>{last ? `LAST RUN ${when(last.ran_at).toUpperCase()}` : 'NO RUNS YET. SET UP supabase/cron.sql'}</Mono>
          {lines.length > 5 ? <Pressable onPress={() => setFull(!full)} hitSlop={8}><Mono size={12} color={c.muted}>{full ? 'LESS' : `ALL ${lines.length}`}</Mono></Pressable> : null}
        </Row>
        {shown.map((l, i) => (
          <Row key={i} gap={2} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 6, backgroundColor: /FAILED|unreachable/i.test(l) ? c.bad : /busy/.test(l) ? c.caution : c.good }} />
            <P muted={!/FAILED/i.test(l)} style={{ flex: 1, fontSize: 13, color: /FAILED/i.test(l) ? c.bad : undefined }} numberOfLines={full ? undefined : 2}>{l}</P>
          </Row>
        ))}
        <P faint style={{ fontSize: 12.5 }}>Syncs every 30 seconds while a game is on, every 5 minutes otherwise: fixtures, scores, points, tables. Clubs and squads refresh twice a day. “Refresh everything” does it now.</P>
        <Row gap={2}>
          <View style={{ flex: 1 }}><Button small variant="secondary" icon="play" title="Run now" loading={run.isPending && !run.variables} onPress={() => run.mutate(false)} /></View>
          <View style={{ flex: 1 }}><Button small variant="ghost" icon="refresh" title="Refresh everything" loading={run.isPending && !!run.variables} onPress={() => run.mutate(true)} /></View>
        </Row>
        <ErrorText error={run.error} />
      </Card>
    </View>
  );
}

/** Every season category with its answer: set automatically at the end of the season, or by hand. */
function SeasonAnswers() {
  const [comp, setComp] = useState<CompId>('PL');
  const cats = usePickCategories(comp);
  const results = useSeasonResults(comp);
  const [editing, setEditing] = useState<PickCategory | null>(null);
  const teams = useTeams();
  const players = usePlayers(comp, true);
  const nameOf = (cat: PickCategory, id: number) => (cat.kind === 'team' ? teams.data?.get(id)?.short_name : players.data?.find((p) => p.id === id)?.name) ?? `#${id}`;
  return (
    <View style={{ gap: space(3) }}>
      <SectionHeader title="Season answers" />
      <Segmented value={comp} onChange={(v) => { setComp(v); setEditing(null); }} options={[{ value: 'PL', label: 'Premier League' }, { value: 'CL', label: 'Champions League' }]} />
      <P muted style={{ fontSize: 13 }}>Champions, places, top scorer and assists settle themselves when the season ends. Most clean sheets and most red cards aren’t in the feed: set those here (ties: pick everyone tied).</P>
      {(cats.data ?? []).map((cat) => {
        const r = results.data?.get(cat.key);
        const manual = cat.key === 'golden_glove' || cat.key === 'most_reds';
        return (
          <Card key={cat.key} stripe={r ? c.good : manual ? c.caution : undefined} style={{ gap: space(2) }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Strong>{cat.label}</Strong>
                <Mono size={11} color={c.faint}>{manual ? 'SET BY HAND' : 'AUTOMATIC'} · {cat.points} PTS EACH</Mono>
              </View>
              <Button small variant={manual && !r ? 'gold' : 'ghost'} title={r ? 'Change' : 'Set'} onPress={() => setEditing(editing?.key === cat.key ? null : cat)} />
            </Row>
            <P style={{ fontSize: 14 }}>{r ? r.answers.map((id) => nameOf(cat, id)).join(' · ') : 'Not settled yet'}</P>
            {editing?.key === cat.key ? <AnswerEditor comp={comp} cat={cat} current={r?.answers ?? []} onDone={() => setEditing(null)} /> : null}
          </Card>
        );
      })}
    </View>
  );
}

function AnswerEditor({ comp, cat, current, onDone }: { comp: CompId; cat: PickCategory; current: number[]; onDone: () => void }) {
  const qc = useQueryClient();
  const ask = useConfirm();
  const teams = useCompTeams(comp);
  const players = usePlayers(comp, cat.kind !== 'team');
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<number[]>(current);
  const options = useMemo(() => {
    const all = cat.kind === 'team'
      ? (teams.data ?? []).map((t) => ({ id: t.id, name: t.name, sub: t.tla }))
      : (players.data ?? []).filter((p) => cat.kind !== 'keeper' || p.position === 'Goalkeeper').map((p) => ({ id: p.id, name: p.name, sub: p.position ?? '' }));
    const s = text.trim().toLowerCase();
    return (s ? all.filter((o) => o.name.toLowerCase().includes(s)) : all).slice(0, 30);
  }, [teams.data, players.data, text, cat.kind]);
  const save = useMutation({
    mutationFn: (answers: number[]) => rpc('admin_set_season_result', { p_competition: comp, p_category: cat.key, p_answers: answers }),
    onSuccess: () => { qc.invalidateQueries(); onDone(); },
  });
  const toggle = (id: number) => setChosen((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <View style={{ gap: space(2), marginTop: space(1) }}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={cat.kind === 'team' ? 'Search clubs…' : 'Search players…'}
        placeholderTextColor={c.faint}
        autoCorrect={false}
        style={{ fontFamily: font.bodySemi, fontSize: 15, color: c.text, backgroundColor: c.bg, borderWidth: 1, borderColor: c.borderStrong, borderRadius: radius.md, paddingHorizontal: space(3), paddingVertical: space(2.5) }}
      />
      <View style={{ maxHeight: 280, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
        {options.map((o, i) => {
          const on = chosen.includes(o.id);
          return (
            <Pressable key={o.id} onPress={() => toggle(o.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(3), paddingVertical: space(2.5), backgroundColor: on ? c.primarySoft : c.surface, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={18} color={on ? c.primary : c.muted} />
              <P style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>{o.name}</P>
              <Mono size={10.5} color={c.faint}>{o.sub}</Mono>
            </Pressable>
          );
        })}
        {!options.length ? <P muted style={{ padding: space(3), fontSize: 13 }}>No matches.</P> : null}
      </View>
      <Label>{chosen.length ? `${chosen.length} chosen` : 'Nothing chosen: saving clears the answer'}</Label>
      <Row gap={2}>
        <View style={{ flex: 1 }}><Button small variant="ghost" title="Cancel" onPress={onDone} /></View>
        <View style={{ flex: 1 }}>
          <Button small title="Save" loading={save.isPending} onPress={async () => {
            if (await ask({ title: `${cat.label}: save?`, message: chosen.length ? 'Everyone who picked one of these scores the points.' : 'This clears the answer and takes the points back.', confirmLabel: 'Save' })) save.mutate(chosen);
          }} />
        </View>
      </Row>
      <ErrorText error={save.error} />
    </View>
  );
}

/** Demo only: play out the current matchday with made-up scores, to preview points and tables. */
function DemoTools() {
  const qc = useQueryClient();
  const sim = useMutation({ mutationFn: () => invoke<{ log: string[] }>('lomo-autopilot', { demo_simulate: true }), onSettled: () => qc.invalidateQueries() });
  return (
    <Card tone="gold" style={{ gap: space(2) }}>
      <Tag label="Demo" color={c.gold} />
      <Strong>Simulate a matchday</Strong>
      <P muted style={{ fontSize: 13 }}>Plays out this week’s Premier League games with made-up scores, so you can see points, the table and the cards. Nothing real is changed.</P>
      <Button small variant="gold" icon="play-forward" title="Simulate the matchday" loading={sim.isPending} onPress={() => sim.mutate()} />
      {sim.data ? <Mono size={11.5} color={c.good}>{sim.data.log.join(' ').toUpperCase()}</Mono> : null}
      <ErrorText error={sim.error} />
    </Card>
  );
}
