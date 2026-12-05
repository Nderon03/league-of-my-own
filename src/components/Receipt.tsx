/**
 * Receipts: a bold call that landed, as a till receipt with a CALLED IT stamp. Shows when you
 * made the call and how long before the start, so nobody can say you didn't. Shared as an image.
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { ShareShot, STORY_H, STORY_W } from './ShareShot';
import { BRAND, SITE } from './ShareCardButton';
import { font } from '@/theme/tokens';

export interface ReceiptData {
  /** your display name */
  name: string;
  /** "Wolves 2–1 Arsenal" */
  call: string;
  /** what happened: "Final: Wolves 2–1 Arsenal" */
  result: string;
  /** "Premier League · Matchday 17" */
  event: string;
  calledAt: string;
  startsAt: string;
  /** "+5 pts" etc. */
  points?: string | null;
}

const PAPER = '#F6F1E4';
const INK = '#1D1A16';
const STAMP = '#D2302C';

/** "2 days 4 hrs" before the start. */
export function headStart(calledAt: string, startsAt: string): string {
  const mins = Math.max(0, Math.round((Date.parse(startsAt) - Date.parse(calledAt)) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} hr${h === 1 ? '' : 's'}` : ''}`;
  if (h) return `${h} hr${h === 1 ? '' : 's'}${m ? ` ${m} min` : ''}`;
  return `${m} min`;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Line({ left, right, bold }: { left: string; right?: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
      <Text style={{ fontFamily: 'Courier', fontWeight: bold ? '700' : '400', fontSize: 13, color: INK, flexShrink: 1 }}>{left}</Text>
      {right ? <Text style={{ fontFamily: 'Courier', fontWeight: bold ? '700' : '400', fontSize: 13, color: INK, textAlign: 'right', flexShrink: 1 }}>{right}</Text> : null}
    </View>
  );
}
const Rule = () => <Text style={{ fontFamily: 'Courier', fontSize: 13, color: INK, opacity: 0.6 }} numberOfLines={1}>{'- '.repeat(40)}</Text>;

/** The torn edge of a till roll. */
function Torn({ flip }: { flip?: boolean }) {
  const w = 300;
  const n = 30;
  const base = flip ? 10 : 0;
  let d = `M0 ${base}`;
  for (let i = 0; i <= n; i++) d += ` L${(w / n) * i} ${i % 2 ? 10 - base : base}`;
  d += ` L${w} ${base} Z`;
  return <Svg width="100%" height={10} viewBox={`0 0 ${w} 10`} preserveAspectRatio="none"><Path d={d} fill={PAPER} /></Svg>;
}

export function ReceiptImage({ r, accent }: { r: ReceiptData; accent: string }) {
  return (
    <View style={{ width: STORY_W, height: STORY_H, backgroundColor: '#0E0E12', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 220, backgroundColor: accent, opacity: 0.28 }} />
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 13, letterSpacing: 3, color: '#FFFFFF', opacity: 0.8, marginBottom: 14 }}>{BRAND}</Text>
      <View style={{ width: 300, transform: [{ rotate: '-1.5deg' }] }}>
        <Torn flip />
        <View style={{ backgroundColor: PAPER, paddingHorizontal: 18, paddingVertical: 16, gap: 7 }}>
          <Text style={{ fontFamily: 'Courier', fontWeight: '700', fontSize: 15, color: INK, textAlign: 'center', letterSpacing: 2 }}>RECEIPT</Text>
          <Text style={{ fontFamily: 'Courier', fontSize: 12, color: INK, textAlign: 'center' }}>{r.event}</Text>
          <Rule />
          <Line left="CALLER" right={r.name.toUpperCase()} />
          <Line left="CALLED" right={when(r.calledAt)} />
          <Line left="HEAD START" right={headStart(r.calledAt, r.startsAt)} />
          <Rule />
          <Line left="THE CALL" bold />
          <Text style={{ fontFamily: 'Courier', fontWeight: '700', fontSize: 19, color: INK }}>{r.call}</Text>
          <Rule />
          <Line left="RESULT" bold />
          <Text style={{ fontFamily: 'Courier', fontSize: 14, color: INK }}>{r.result}</Text>
          {r.points ? <><Rule /><Line left="TOTAL" right={r.points} bold /></> : null}
          <Rule />
          <Text style={{ fontFamily: 'Courier', fontSize: 11, color: INK, textAlign: 'center', opacity: 0.75 }}>NO REFUNDS. NO TAKE-BACKS.</Text>
          <View style={{ position: 'absolute', right: 10, top: 118, transform: [{ rotate: '-14deg' }], borderWidth: 3, borderColor: STAMP, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, opacity: 0.88 }}>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, color: STAMP, letterSpacing: 1 }}>CALLED IT</Text>
          </View>
        </View>
        <Torn />
      </View>
      <Text style={{ fontFamily: font.bodySemi, fontSize: 12, color: '#FFFFFF', opacity: 0.7, marginTop: 18 }}>{SITE}</Text>
    </View>
  );
}

/** "Receipt" button: opens the share sheet for this call. */
export function ReceiptButton({ r, accent, compact }: { r: ReceiptData; accent: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Share your receipt" hitSlop={8}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: compact ? 8 : 12, paddingVertical: compact ? 4 : 7, borderRadius: 999, backgroundColor: STAMP }}>
        <Ionicons name="receipt-outline" size={compact ? 12 : 14} color="#FFFFFF" />
        <Text style={{ fontFamily: font.bodySemi, fontSize: compact ? 11 : 13, color: '#FFFFFF' }}>Receipt</Text>
      </Pressable>
      {open ? (
        <ShareShot width={STORY_W} height={STORY_H} fileName="receipt.png" accent={accent} text={`Called it: ${r.call}. ${SITE}`}
          render={() => <ReceiptImage r={r} accent={accent} />} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
