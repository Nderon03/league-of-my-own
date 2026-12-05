/**
 * "Matchday 14 is done": when every match of a round you called is played, a full-screen moment
 * on Matchday (the same one all three apps use: RevealMoment.tsx). Reveal → your points count up
 * (bonuses and your club's ×2 included), where it left you, your best call. Seen is remembered
 * on this device; one round at a time, the latest first.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLeaderboard } from '@/lib/data';
import { doneRound, isFinished, pointsFor, summarise, type Round } from '@/lib/matchday';
import { useAuth } from '@/providers/AuthProvider';
import { Mark } from './Logo';
import { Button } from './ui';
import { RevealGate, RevealModal, ScoreReveal } from './RevealMoment';
import { chime } from '@/lib/sfx';
import { space } from '@/theme/tokens';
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
  const show = !!round && !!seen && !seen.has(key);
  const table = useLeaderboard(comp, null, round?.matchday ?? null, show && round?.matchday != null);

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
  return (
    <RevealModal onClose={close}>
      <ScoreReveal
        label={`${comp === 'CL' ? 'Champions League' : 'Premier League'} · ${round.label}`}
        points={me?.points ?? s.points}
        rank={me && rows.length > 1 ? rank : undefined}
        of={me && rows.length > 1 ? rows.length : undefined}
        line={`${s.exact} exact score${s.exact === 1 ? '' : 's'} · ${s.results} result${s.results === 1 ? '' : 's'} right · ${called.length} called`}
        best={top ? { title: `${name(top.m.home_team_id)} ${top.p.home}–${top.p.away} ${name(top.m.away_team_id)}`, detail: top.pts === 5 ? 'Spot on: the exact score.' : `Right result (it finished ${top.m.home_goals}–${top.m.away_goals}).` } : null}
      />
      <View style={{ gap: space(2) }}>
        <Button title="Back to Matchday" icon="football-outline" onPress={close} />
      </View>
    </RevealModal>
  );
}
