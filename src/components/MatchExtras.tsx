/**
 * The strip under a match card: derby and your-club doubles, the upset meter, your bold call,
 * and the bonuses you got once it's over (with a receipt for a bold call that landed).
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bonusLines, upsetPreview, type Bonus } from '@/lib/bonusRules';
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

/** Three bars, lit by how big an upset it would be. Tap for what it means. */
function UpsetMeter({ level, label, open, onPress }: { level: number; label: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Upset meter ${level} of 3. ${label}. What does this mean?`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: open ? 'rgba(255,213,74,0.22)' : 'rgba(255,255,255,0.1)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {[1, 2, 3].map((i) => <View key={i} style={{ width: 3, height: 4 + i * 3, borderRadius: 1, backgroundColor: i <= level ? '#FFD54A' : fg(0.25) }} />)}
      </View>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: fg(0.85) }}>{label}</Text>
      <Ionicons name="information-circle-outline" size={12} color={fg(0.7)} />
    </Pressable>
  );
}

/** The underdog bonus, in a sentence: it's only paid to people who backed them. */
export function upsetTip(team: string, points: number, draw: number): string {
  return `${team} are the underdogs. If ${team} win, you get +${points} on top, but only if your prediction has ${team} winning.${draw ? ` Call a draw and it ends level: +${draw}.` : ''}`;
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
  onBold?: (on: boolean) => void;
  accent: string;
  /** for the receipt */
  me?: string;
  event?: string;
}

export function MatchExtras({ match, home, away, prediction, now, derby, club, bonus, onBold, accent, me, event }: MatchExtrasProps) {
  const started = now >= Date.parse(match.kickoff);
  const final = match.status === 'FINISHED' && match.home_goals != null && match.away_goals != null;
  const hn = home?.short_name ?? 'Home';
  const an = away?.short_name ?? 'Away';
  const upset = upsetPreview(match.home_rank, match.away_rank);
  const lines = bonusLines(bonus);
  const [tip, setTip] = React.useState(false);
  const landed = final && !!prediction?.bold && (bonus?.base ?? 0) > 0;

  const chips: React.ReactNode[] = [];
  if (derby) chips.push(<Chip key="d" icon="flame" label={`${derby.toUpperCase()} · ×2`} color="#FFFFFF" bg="rgba(210,48,44,0.75)" />);
  if (club) chips.push(<Chip key="c" icon="heart" label="YOUR CLUB · ×2" color="#FFFFFF" bg="rgba(255,255,255,0.18)" />);
  if (!started && upset) chips.push(<UpsetMeter key="u" level={upset.points} label={`${upset.side === 'home' ? hn : an} win +${upset.points}`} open={tip} onPress={() => setTip((v) => !v)} />);
  if (!started && prediction && onBold) {
    chips.push(
      <Pressable key="b" onPress={() => onBold(!prediction.bold)} accessibilityRole="switch" accessibilityState={{ checked: !!prediction.bold }} aria-checked={!!prediction.bold} accessibilityLabel="Bold call" hitSlop={6}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: prediction.bold ? FLAME : fg(0.3), backgroundColor: prediction.bold ? FLAME : 'transparent' }}>
        <Ionicons name={prediction.bold ? 'megaphone' : 'megaphone-outline'} size={11} color={prediction.bold ? '#FFFFFF' : fg(0.8)} />
        <Text style={{ fontFamily: font.bodySemi, fontSize: 11, color: prediction.bold ? '#FFFFFF' : fg(0.8) }}>{prediction.bold ? 'BOLD CALL' : 'Make it bold'}</Text>
      </Pressable>,
    );
  }
  if (started && prediction?.bold && !final) chips.push(<Chip key="b" icon="megaphone" label="BOLD CALL" color="#FFFFFF" bg={FLAME} />);

  if (!chips.length && !lines.length && !landed && !(final && prediction?.bold)) return null;

  return (
    <View style={{ gap: 8, paddingHorizontal: 14, paddingBottom: 12 }}>
      {chips.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>{chips}</View> : null}
      {tip && upset && !started ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: fg(0.85), textAlign: 'center' }}>{upsetTip(upset.side === 'home' ? hn : an, upset.points, upset.draw)}</Text> : null}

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
              points: `+${(bonus?.base ?? 0) + (bonus ? bonus.rarity + bonus.derby + bonus.club + bonus.upset : 0)} pts`,
            }} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
