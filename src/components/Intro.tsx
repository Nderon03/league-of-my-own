import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Button } from './ui';
import { Mark } from './Logo';
import { Walkthrough, type Slide } from './Walkthrough';
import { c, font, space } from '@/theme/tokens';

const KEY = 'lomo-seen-intro-v1';

const SLIDES: Slide[] = [
  {
    icon: 'football', color: c.primary, title: 'Your league. Your mates. Your calls.',
    body: 'A quick look at how it works. Takes twenty seconds.',
    hero: (
      <View style={{ alignItems: 'center', gap: space(4) }}>
        <Mark size={110} />
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 34, lineHeight: 36, color: c.text, textAlign: 'center' }}>LEAGUE OF <Text style={{ color: c.primary }}>MY OWN</Text></Text>
      </View>
    ),
  },
  { icon: 'football-outline', color: c.primary, title: 'Call every score', body: 'Premier League and Champions League. 3 points for the right result, 5 for the exact score. Change it right up to kick-off; nobody sees it until then.' },
  { icon: 'heart', color: c.primary, title: 'Your team scores double', body: 'Pick the club you support on Matchday. Every one of their games scores double points, and you never lose points for it. Switch once every 30 days.' },
  { icon: 'trophy-outline', color: c.gold, title: 'Call the season', body: 'Champions, top four, the drop, top scorer, assists, clean sheets, red cards. Open until the first kick-off on New Year’s Day.' },
  { icon: 'flash', color: c.push, title: 'TOP BINS', body: 'A daily quiz: ten shots, 15 seconds each. Right answer, top corner. Quick answers and a run of them score more.' },
  { icon: 'shirt-outline', color: c.cyan, title: 'Level up your card', body: 'Every match you call earns XP, with more for points and more again for an exact score. Climb from Sunday League to Legend and unlock kits, crests, trophies and effects. Badges come from how you play.' },
  { icon: 'bulb-outline', color: c.gold, title: 'Sports Brain', body: 'Booked It, Grand Pix and League of My Own share one sign-in. Play all three for one rating across wrestling, F1 and football; they’re linked on your Me tab.' },
  { icon: 'people-outline', color: c.good, title: 'Bring your mates', body: 'Start a table in Tables and send the link. Take on a friend in a weekly battle: most points from Monday to Sunday wins.' },
];

/** Shown once, a moment after the first visit (after the splash). */
export function Intro() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      AsyncStorage.getItem(KEY).then((v) => live && setShow(!v)).catch(() => {});
    }, 2600);
    return () => { live = false; clearTimeout(t); };
  }, []);
  if (!show) return null;
  return <Walkthrough slides={SLIDES} done="Kick off" onClose={() => { setShow(false); AsyncStorage.multiSet([[KEY, '1'], ['lomo-seen-club-news-v1', '1']]).catch(() => {}); }} />;
}

/** The same walkthrough, any time, from Me. */
export function HowItWorksButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button small variant="ghost" icon="help-circle-outline" title="How it works" onPress={() => setOpen(true)} />
      {open ? <Walkthrough slides={SLIDES} done="Got it" onClose={() => setOpen(false)} /> : null}
    </>
  );
}
