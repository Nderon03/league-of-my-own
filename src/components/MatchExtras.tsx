/**
 * The strip under a match card: derby and your-club doubles, the upset meter, your bold call,
 * the half-time call while it's open, and the bonuses you got once it's over (with a receipt for
 * a bold call that landed).
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bonusLines, liveCallOpen, upsetPreview, type Bonus } from '@/lib/bonusRules';
import type { SecondHalfCall } from '@/lib/bonuses';
import type { Match, Prediction, Team } from '@/lib/types';
import { ReceiptButton } from './Receipt';
import { font } from '@/theme/tokens';

const fg = (a: number) => `rgba(255,255,255,${a})`;
const FLAME = '#FF7A2F';

function Chip({ icon, label, color = fg(0.85), bg = 'rgba(255,255,255,0.1)' }: { icon?: React.ComponentProps<typeof Ionicons>['name']; label: string; color?: string; bg?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: bg }}>
      {icon ? <Ionicons name={icon} size={11} color={color} /> : null}
      <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

/** Three bars, lit by how big an upset it would be. */
function UpsetMeter({ level, label }: { level: number; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' }} accessibilityLabel={`Upset meter ${level} of 3. ${label}`}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {[1, 2, 3].map((i) => <View key={i} style={{ width: 3, height: 4 + i * 3, borderRadius: 1, backgroundColor: i <= level ? '#FFD54A' : fg(0.25) }} />)}
      </View>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: fg(0.85) }}>{label}</Text>
    </View>
  );
}

export interface MatchExtrasProps {
  match: Match;
  home?: Team;
  away?: Team;
  prediction?: Prediction;
  now: number;
  derby?: string | null;
  /** your club is playing (double points) */
  club?: boolean;
  bonus?: Bonus;
  liveCall?: SecondHalfCall | null;
  onBold?: (on: boolean) => void;
  onLiveCall?: (call: SecondHalfCall) => void;
  accent: string;
  /** for the receipt */
  me?: string;
  event?: string;
}

export function MatchExtras({ match, home, away, prediction, now, derby, club, bonus, liveCall, onBold, onLiveCall, accent, me, event }: MatchExtrasProps) {
  const started = now >= Date.parse(match.kickoff);
  const final = match.status === 'FINISHED' && match.home_goals != null && match.away_goals != null;
  const hn = home?.short_name ?? 'Home';
  const an = away?.short_name ?? 'Away';
  const upset = upsetPreview(match.home_rank, match.away_rank);
  const callOpen = !!onLiveCall && liveCallOpen(match, now);
  const lines = bonusLines(bonus);
  const landed = final && !!prediction?.bold && (bonus?.base ?? 0) > 0;

  const chips: React.ReactNode[] = [];
  if (derby) chips.push(<Chip key="d" icon="flame" label={`${derby.toUpperCase()} · ×2`} color="#FFFFFF" bg="rgba(210,48,44,0.75)" />);
  if (club) chips.push(<Chip key="c" icon="heart" label="YOUR CLUB · ×2" color="#FFFFFF" bg="rgba(255,255,255,0.18)" />);
  if (!started && upset) chips.push(<UpsetMeter key="u" level={upset.points} label={`${upset.side === 'home' ? hn : an} win +${upset.points}`} />);
  if (!started && prediction && onBold) {
    chips.push(
      <Pressable key="b" onPress={() => onBold(!prediction.bold)} accessibilityRole="switch" accessibilityState={{ checked: !!prediction.bold }} accessibilityLabel="Bold call" hitSlop={6}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: prediction.bold ? FLAME : fg(0.3), backgroundColor: prediction.bold ? FLAME : 'transparent' }}>
        <Ionicons name={prediction.bold ? 'megaphone' : 'megaphone-outline'} size={11} color={prediction.bold ? '#FFFFFF' : fg(0.8)} />
        <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: prediction.bold ? '#FFFFFF' : fg(0.8) }}>{prediction.bold ? 'BOLD CALL' : 'Make it bold'}</Text>
      </Pressable>,
    );
  }
  if (started && prediction?.bold && !final) chips.push(<Chip key="b" icon="megaphone" label="BOLD CALL" color="#FFFFFF" bg={FLAME} />);

  const showCall = callOpen || (liveCall && !final);
  if (!chips.length && !showCall && !lines.length && !landed && !(final && prediction?.bold)) return null;

  return (
    <View style={{ gap: 8, paddingHorizontal: 14, paddingBottom: 12 }}>
      {chips.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>{chips}</View> : null}

      {callOpen ? (
        <View style={{ gap: 6, padding: 10, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.28)', borderWidth: 1, borderColor: fg(0.18) }}>
          <Text style={{ fontFamily: font.bodySemi, fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' }}>Half-time call: who wins the second half? +2</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['home', 'level', 'away'] as const).map((k) => {
              const on = liveCall === k;
              return (
                <Pressable key={k} onPress={() => onLiveCall!(k)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, backgroundColor: on ? accent : 'rgba(255,255,255,0.1)' }}>
                  <Text style={{ fontFamily: font.bodySemi, fontSize: 12.5, color: '#FFFFFF' }} numberOfLines={1}>{k === 'home' ? hn : k === 'away' ? an : 'Level'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : liveCall && !final ? (
        <Text style={{ fontFamily: font.body, fontSize: 12, color: fg(0.75), textAlign: 'center' }}>Your second-half call: {liveCall === 'home' ? hn : liveCall === 'away' ? an : 'level'}</Text>
      ) : null}

      {final && (lines.length || prediction?.bold) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {lines.map((l) => <Chip key={l} label={l} color="#0B0B0F" bg="#FFD54A" />)}
          {prediction?.bold && !landed ? <Chip icon="megaphone-outline" label="Bold call missed" /> : null}
          {landed && prediction ? (
            <ReceiptButton compact accent={accent} r={{
              name: me ?? 'Me',
              call: `${hn} ${prediction.home}–${prediction.away} ${an}`,
              result: `Final: ${hn} ${match.home_goals}–${match.away_goals} ${an}`,
              event: event ?? 'League of My Own',
              calledAt: prediction.predicted_at,
              startsAt: match.kickoff,
              points: `+${(bonus?.base ?? 0) + (bonus ? bonus.rarity + bonus.derby + bonus.club + bonus.upset + bonus.half_time : 0)} pts`,
            }} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
