import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button, Card, Label, P, Row, Strong } from './ui';
import { c, font, space } from '@/theme/tokens';

const KEY = 'lomo-seen-intro-v1';
const STEPS: [React.ComponentProps<typeof Ionicons>['name'], string, string, string][] = [
  ['football-outline', c.primary, 'Call every score', 'Premier League and Champions League. 3 points for the right result, 5 for the exact score. Change it right up to kick-off; nobody sees it until then.'],
  ['trophy-outline', c.gold, 'Call the season', 'Champions, top four, the drop, top scorer, assists, clean sheets, red cards. Open until the first kick-off on New Year’s Day.'],
  ['flash', c.push, 'TOP BINS', 'A daily quiz: ten shots, 15 seconds each. Right answer, top corner. Quick answers and a run of them score more.'],
];

/** Shown once, on the first visit: how it works. */
export function Intro() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => setShow(!v)).catch(() => setShow(false));
  }, []);
  if (!show) return null;
  const done = () => {
    setShow(false);
    AsyncStorage.setItem(KEY, '1').catch(() => {});
  };
  return (
    <Card style={{ gap: space(4) }}>
      <View style={{ alignItems: 'center', paddingVertical: space(3) }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 34, lineHeight: 36, color: c.text, textAlign: 'center' }}>LEAGUE OF <Text style={{ color: c.primary }}>MY OWN</Text></Text>
        <P faint style={{ fontSize: 12.5, marginTop: space(2) }}>Your league. Your mates. Your calls.</P>
      </View>
      <Label color={c.primary}>How it works</Label>
      {STEPS.map(([icon, color, title, body], i) => (
        <Row key={title} gap={3} style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: `${color}22`, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={icon} size={17} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <Strong>{i + 1}. {title}</Strong>
            <P muted style={{ fontSize: 14 }}>{body}</P>
          </View>
        </Row>
      ))}
      <Button title="Kick off" onPress={done} />
    </Card>
  );
}
