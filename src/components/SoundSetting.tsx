/** Sounds on or off (TOP BINS kicks, the net, the bar and the whistle; vibration on phones). */
import React, { useState } from 'react';
import { Platform, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { P, Row, Strong } from './ui';
import { chime } from '@/lib/sfx';
import { setSoundsOn, soundsOn } from '@/lib/sound';
import { c, space } from '@/theme/tokens';

export function SoundSetting() {
  const [on, setOn] = useState(soundsOn());
  return (
    <Row gap={3}>
      <Ionicons name="musical-notes-outline" size={20} color={c.primary} />
      <View style={{ flex: 1, gap: space(0.5) }}>
        <Strong>Sounds</Strong>
        <P muted style={{ fontSize: 13 }}>{Platform.OS === 'web' ? 'Short sounds in TOP BINS: the kick, the net, the bar, the whistle.' : 'Vibration in TOP BINS.'}</P>
      </View>
      <Switch accessibilityLabel="Sounds" value={on} onValueChange={async (v) => { setOn(v); await setSoundsOn(v); if (v) chime(0.3); }} trackColor={{ true: c.primary, false: c.raised }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} />
    </Row>
  );
}
