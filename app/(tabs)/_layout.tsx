import React from 'react';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { c, font } from '@/theme/tokens';
import { HomeButton } from '@/components/HomeButton';
import { useTBToday } from '@/lib/topbins';

type Icon = React.ComponentProps<typeof Ionicons>['name'];
const icon = (on: Icon, off: Icon) => ({ color, focused, size }: { color: string; focused: boolean; size: number }) => <Ionicons name={focused ? on : off} color={color} size={size - 2} />;

/** A small dot on a tab: today's daily game is waiting. */
const DOT = { minWidth: 8, width: 8, height: 8, borderRadius: 4, paddingHorizontal: 0, fontSize: 1, lineHeight: 8, color: 'transparent', backgroundColor: c.primary, top: 4 } as const;

export default function TabsLayout() {
  const tb = useTBToday();
  const quizWaiting = !!tb.data?.shots?.length && tb.data.shots.every((s) => s.state === 'todo');
  const narrow = useWindowDimensions().width < 360;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        // every tab but home gets a house, top left, to jump straight back
        headerLeft: route.name === 'index' ? undefined : () => <HomeButton inHeader />,
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.text,
        headerTitleStyle: { fontFamily: font.display, fontSize: 22, letterSpacing: 0.4 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: c.primary, borderTopWidth: 2, height: 66, paddingTop: 4, paddingBottom: 5 },
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.faint,
        // 11px at the smallest; narrow phones get slightly tighter letters
        tabBarLabelStyle: { fontFamily: font.bodySemi, fontSize: 11, lineHeight: 15, letterSpacing: narrow ? -0.2 : 0 },
        sceneStyle: { backgroundColor: c.bg },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Matchday', headerShown: false, tabBarIcon: icon('football', 'football-outline') as never }} />
      <Tabs.Screen name="season" options={{ title: 'Season', headerShown: false, tabBarIcon: icon('trophy', 'trophy-outline') as never }} />
      <Tabs.Screen name="top-bins" options={{ tabBarBadge: quizWaiting ? '' : undefined, tabBarBadgeStyle: DOT, title: 'Top Bins', headerShown: false, tabBarIcon: icon('flash', 'flash-outline') as never }} />
      <Tabs.Screen name="groups" options={{ title: 'Tables', headerShown: false, tabBarIcon: icon('podium', 'podium-outline') as never }} />
      <Tabs.Screen name="me" options={{ title: 'Me', headerTitle: 'DRESSING ROOM', tabBarIcon: icon('shirt', 'shirt-outline') as never }} />
    </Tabs>
  );
}
