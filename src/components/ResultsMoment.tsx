/**
 * "Matchday 14 is done": when every match of a round you called is played, a full-screen moment
 * on Matchday (the same one all three apps use: RevealMoment.tsx). Reveal → your points count up
 * (bonuses and your club's ×2 included), where it left you, your best call. Seen is remembered
 * on this device; one round at a time, the latest first.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLeaderboard } from '@/lib/data';
import { doneRound, isFinished, pointsFor, runThrough, summarise, type Round, type RunRow } from '@/lib/matchday';
import { useMyBonuses } from '@/lib/bonuses';
import { useAuth } from '@/providers/AuthProvider';
import { Mark } from './Logo';
import { Button } from './ui';
import { RevealGate, RevealModal, ScoreReveal } from './RevealMoment';
import { chime } from '@/lib/sfx';
import { c, font, radius, space } from '@/theme/tokens';
import type { CompId, Prediction, Team } from '@/lib/types';

const SEEN = 'lomo-seen-results-v1';
let closedThisVisit = false;

export function ResultsMoment({ comp, rounds, preds, teams, now }: {
  comp: CompId; rounds: Round[]; preds: Map<number, Prediction> | undefined; teams: Map<number, Team> | undefined; now: number;
}) {
  const { userId } = useAuth();
  const [seen, setSeen] = useState<Set<string> | null>(null);
  const [open, setOpen] = useState(!closedThisVisit);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    Promise.all([AsyncStorage.getItem(SEEN), AsyncStorage.getItem('lomo-seen-intro-v1')])
      .then(([v, intro]) => setSeen(intro ? new Set(JSON.parse(v ?? '[]') as string[]) : null))
      .catch(() => setSeen(null));
  }, []);
  const round = useMemo(() => doneRound(rounds, preds, now), [rounds, preds, now]);
  const key = round ? `${comp}:${round.matches[0].season}:${round.key}` : '';
  // once revealed it stays up until you close it (revealing marks the round seen)
  const show = !!round && !!seen && (!seen.has(key) || revealed);
  const table = useLeaderboard(comp, null, round?.matchday ?? null, show && round?.matchday != null);
  const bonuses = useMyBonuses(comp, round?.matchday ?? null);

  if (!open || !show || !round || !preds) return null;
  const close = () => { closedThisVisit = true; setOpen(false); };
  const s = summarise(round, preds, now);

  if (!revealed) {
    return (
      <RevealModal onClose={close}>
        <RevealGate
          mark={<Mark size={72} />}
          kicker="FULL TIME"
          title={`${round.label} is done`}
          blurb="Every match is in. Ready to see how you did?"
          onReveal={() => {
            const next = new Set(seen).add(key);
            setSeen(next);
            AsyncStorage.setItem(SEEN, JSON.stringify([...next].slice(-40))).catch(() => {});
            setRevealed(true);
            chime(0.6);
          }}
          onLater={close}
        />
      </RevealModal>
    );
  }

  const rows = table.data ?? [];
  const me = rows.find((r) => r.user_id === userId);
  const rank = me ? rows.filter((r) => r.points > me.points).length + 1 : undefined;
  // best call: an exact score first, the most points next
  const called = round.matches.filter((m) => isFinished(m) && preds.has(m.id)).map((m) => ({ m, p: preds.get(m.id)!, pts: pointsFor(m, preds.get(m.id)) ?? 0 }));
  const top = called.filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts)[0];
  const name = (id: number | null) => (id != null ? teams?.get(id)?.short_name : null) ?? '?';
  // every match you called, in order, with your points and bonuses: the header shows the same total
  const run = runThrough(round, preds, bonuses.data);
  return (
    <RevealModal onClose={close}>
      <ScoreReveal
        label={`${comp === 'CL' ? 'Champions League' : 'Premier League'} · ${round.label}`}
        points={run.rows.length ? run.total : me?.points ?? s.points}
        rank={me && rows.length > 1 ? rank : undefined}
        of={me && rows.length > 1 ? rows.length : undefined}
        line={`${s.exact} exact score${s.exact === 1 ? '' : 's'} · ${s.results} result${s.results === 1 ? '' : 's'} right · ${called.length} called`}
        best={top ? { title: `${name(top.m.home_team_id)} ${top.p.home}–${top.p.away} ${name(top.m.away_team_id)}`, detail: top.pts === 5 ? 'Spot on: the exact score.' : `Right result (it finished ${top.m.home_goals}–${top.m.away_goals}).` } : null}
      />
      {run.rows.length ? <RunThrough rows={run.rows} total={run.total} name={name} /> : null}
      <View style={{ gap: space(2) }}>
        <Button title="Back to Matchday" icon="football-outline" onPress={close} />
      </View>
    </RevealModal>
  );
}

const TONE = { exact: () => c.good, result: () => c.orange, wrong: () => c.bad };
const VERDICT = { exact: 'Exact score', result: 'Right result', wrong: 'Wrong' };

/** Your matches, one by one: green exact, orange right result, red wrong, with the points each earned and the tally. */
function RunThrough({ rows, total, name }: { rows: RunRow[]; total: number; name: (id: number | null) => string }) {
  return (
    <View style={{ gap: space(2) }}>
      <View style={{ flexDirection: 'row', gap: space(3), justifyContent: 'center' }} accessibilityLabel="Green: exact score. Orange: right result. Red: wrong.">
        {(['exact', 'result', 'wrong'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 9, height: 9, borderRadius: 2, borderWidth: 2, borderColor: TONE[k]() }} />
            <Text style={{ fontFamily: font.body, fontSize: 11.5, color: c.muted }}>{VERDICT[k]}</Text>
          </View>
        ))}
      </View>
      {rows.map((r) => {
        const tone = TONE[r.verdict]();
        const fixture = `${name(r.match.home_team_id)} ${r.match.home_goals}–${r.match.away_goals} ${name(r.match.away_team_id)}`;
        return (
          <View key={r.match.id} accessible accessibilityLabel={`${fixture}. You said ${r.pred.home}–${r.pred.away}. ${VERDICT[r.verdict]}. ${r.total} points${r.bonusParts.length ? `, including ${r.bonusParts.map((b) => `${b.label} ${b.pts}`).join(', ')}` : ''}.`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5), paddingHorizontal: space(3), borderRadius: radius.md, borderWidth: 2, borderColor: tone, backgroundColor: c.surface }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.bodySemi, fontSize: 14.5, color: c.text }} numberOfLines={1}>{fixture}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12.5, color: c.muted }} numberOfLines={2}>
                You said {r.pred.home}–{r.pred.away} · <Text style={{ color: tone, fontFamily: font.bodySemi }}>{VERDICT[r.verdict]}</Text>
                {r.bonusParts.length ? ` · ${r.base} + ${r.bonusParts.map((b) => `${b.pts} ${b.label.toLowerCase()}`).join(' + ')}` : ''}
              </Text>
            </View>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 20, color: r.total > 0 ? tone : c.faint }}>{r.total > 0 ? `+${r.total}` : '0'}</Text>
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space(3), paddingVertical: space(2.5), borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
        <Text style={{ fontFamily: font.bodySemi, fontSize: 13, letterSpacing: 1, color: c.muted }}>TOTAL</Text>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 22, color: c.text }}>{total} pts</Text>
      </View>
    </View>
  );
}
