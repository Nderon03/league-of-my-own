/**
 * The player card: what everyone sees when they open your profile. Your kit as the background,
 * your shirt, crest or trophy, your squad number, your terrace chant, the club you support, your
 * level and the badges you chose — framed in your level's border.
 */
import React, { useId, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Mark } from './Logo';
import { CardEffect, CardPattern } from './CardFx';
import { Art } from './Art';
import { Morph } from './Morph';
import { TierFrame, tierFor, type Tier } from './TierFrame';
import { TierUp } from './TierUp';
import { Tilt } from './Tilt';
import type { Look } from '@/lib/cosmetics';
import { BORDER_COLOR, type LevelInfo } from '@/lib/progress';
import type { Badge } from '@/lib/badges';
import { c, font, radius, space } from '@/theme/tokens';

const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');
const LIGHT = new Set(['monochrome', 'gold', 'diamond', 'tangerine']);

function KitBackground({ look, width, height }: { look: Look; width: number; height: number }) {
  if (look.kit.cycle) {
    return (
      <View style={{ position: 'absolute', left: 0, top: 0, width, height }}>
        <Morph pairs={look.kit.cycle}>{(colors) => <KitFill colors={colors} width={width} height={height} />}</Morph>
      </View>
    );
  }
  return <View style={{ position: 'absolute', left: 0, top: 0 }}><KitFill colors={look.kit.colors} width={width} height={height} /></View>;
}

function KitFill({ colors, width, height }: { colors: [string, string]; width: number; height: number }) {
  const id = useSvgId();
  const [a, b] = colors;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`k${id}`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#k${id})`} />
    </Svg>
  );
}

export interface PlayerCardProps {
  name: string;
  username: string;
  look: Look;
  info: LevelInfo;
  streak?: number;
  badges?: Badge[];
  favTeamName?: string | null;
  width: number;
  /** play the tier-up: the frame of this (old) tier breaks and the card's own slams on */
  tierUp?: Tier;
}

export function PlayerCard({ name, username, look, info, streak = 0, badges = [], favTeamName, width, tierUp }: PlayerCardProps) {
  const height = Math.round(width * 0.66);
  const light = LIGHT.has(look.kit.key);
  const ink = light ? '#120818' : '#FFFFFF';
  const soft = light ? 'rgba(18,8,24,0.72)' : 'rgba(255,255,255,0.78)';
  const frame = info.border === 'none' ? 'rgba(255,255,255,0.14)' : BORDER_COLOR[info.border];
  const shadow = light ? { textShadowColor: 'rgba(255,255,255,0.55)', textShadowRadius: 6 } : { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };
  const pad = space(4);
  const tier = tierFor(info.level, info.legendLaps);
  const [swapped, setSwapped] = useState(!tierUp);
  const under = swapped ? tier : tierUp!;
  const artW = Math.round(height * 0.5);
  const nameRoom = width - pad * 2 - artW - space(3);
  const oneLine = Math.min(30, width * 0.075, nameRoom / (Math.max(4, name.length) * 0.62));
  const twoLines = oneLine < 17;
  const nameSize = twoLines ? Math.max(15, Math.min(22, (nameRoom * 2) / (name.length * 0.62))) : oneLine;
  return (
    <Tilt width={width} height={height} radius={radius.xl} tier={tier}>
    <View
      accessible
      accessibilityLabel={`${name}'s player card. ${info.title}${look.number ? `, number ${look.number}` : ''}${look.tagline ? `. "${look.tagline}"` : ''}`}
      style={{ width, height, borderRadius: radius.xl, overflow: 'hidden' }}
    >
      <KitBackground look={look} width={width} height={height} />
      <CardPattern look={look} width={width} height={height} />
      <CardEffect look={look} width={width} height={height} />
      <TierFrame tier={under} layer="under" width={width} height={height} radius={radius.xl} />
      {look.number ? (
        <Text style={{ position: 'absolute', right: space(3), bottom: -height * 0.12, fontFamily: font.displayHeavy, fontSize: height * 0.62, color: ink, opacity: 0.14 }}>{look.number}</Text>
      ) : null}
      <View style={{ flex: 1, padding: pad, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
            <Mark size={22} />
            <View style={{ backgroundColor: frame, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill }}>
              <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: info.border === 'none' ? '#fff' : '#14031C' }}>
                {info.title.toUpperCase()}{info.legendLaps ? ` ★${info.legendLaps}` : ''}
              </Text>
            </View>
          </View>
          {streak >= 2 ? (
            <View style={{ backgroundColor: c.pushFill, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Ionicons name="flame" size={12} color="#fff" />
              <Text style={{ fontFamily: font.mono, fontSize: 11, color: '#fff' }}>{streak}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3) }}>
          <Art name={name} look={look} size={artW} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontFamily: font.displayHeavy, fontSize: nameSize, lineHeight: nameSize * 1.05, color: ink, textTransform: 'uppercase', ...shadow }} numberOfLines={twoLines ? 2 : 1}>{name}</Text>
            <Text style={{ fontFamily: font.mono, fontSize: 11.5, color: soft, ...shadow }} numberOfLines={1}>@{username}</Text>
            {look.title ? (
              <View style={{ alignSelf: 'flex-start', marginTop: 4, borderWidth: 1, borderColor: '#F5C451', backgroundColor: 'rgba(18,8,24,0.6)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.sm }}>
                <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: '#F5C451' }} numberOfLines={1}>★ {look.title.name.toUpperCase()}</Text>
              </View>
            ) : null}
            {look.tagline && !(twoLines && width < 380) ? <Text style={{ fontFamily: font.bodySemi, fontSize: 13, color: ink, marginTop: 4, fontStyle: 'italic', ...shadow }} numberOfLines={2}>“{look.tagline}”</Text> : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(2) }}>
          <View style={{ flexDirection: 'row', gap: 6, flexShrink: 1 }}>
            {badges.map((bd) => (
              <View key={bd.key} accessibilityLabel={`${bd.name}, ${bd.tier}`} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(18,8,24,0.55)', borderWidth: 1.5, borderColor: bd.color, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={bd.icon as never} size={14} color={bd.color} />
              </View>
            ))}
          </View>
          {favTeamName ? (
            <Text style={{ fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 0.6, color: soft, textTransform: 'uppercase', flexShrink: 1, textAlign: 'right', ...shadow }} numberOfLines={1}>Supports {favTeamName}</Text>
          ) : null}
        </View>
      </View>
      {tierUp ? null : <TierFrame tier={tier} layer="over" width={width} height={height} radius={radius.xl} />}
    </View>
    {tierUp ? <TierUp from={tierUp} to={tier} width={width} height={height} radius={radius.xl} onSwap={() => setSwapped(true)} /> : null}
    </Tilt>
  );
}
