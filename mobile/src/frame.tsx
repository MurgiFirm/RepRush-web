/**
 * The parts around a design screen: getting from one screen to another, and the tab bar.
 */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { router, useNavigation } from 'expo-router';
import screens from './design/screens.json';
import { tabRoots } from './design/images';
import { Bump, spring } from './motion';
import { useTheme } from './theme';
import { Icon, IconName, Press, T } from './ui';

export const all = screens as unknown as Record<string, import('./design/screen').Screen>;
export const path = (id: string) => (all[id]?.sheet ? `/sheet/${id}` : `/s/${id}`) as '/';

/** `go(to)` from the screen `id`: back arrows go back, tabs return to their page, the rest go on. */
export function useGo(id: string) {
  const navigation = useNavigation();
  return (to: string, back?: boolean) => {
    if (to === id) return;
    if (back && router.canGoBack()) return router.back();
    const stacked = navigation.getState()?.routes.some((r) => (r.params as { id?: string } | undefined)?.id === to);
    if (stacked || tabRoots.includes(to)) return router.dismissTo(path(to));
    // A sheet's answer replaces the sheet, so going back never reopens the question.
    if (all[id]?.sheet) return router.replace(path(to));
    router.push(path(to));
  };
}

const TABS: [string, string, IconName][] = [['builder', 'Train', 'dumbbell'], ['home', 'Home', 'home'], ['ranks', 'Ranks', 'plate'], ['feed', 'Friends', 'friends'], ['profile', 'Profile', 'user']];
let lastPill = -1;

/** The five tabs, with a pill that slides from the tab you were on to this one. */
export function TabBar({ active, onTab }: { active: string; onTab: (to: string) => void }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const each = (width - 20) / TABS.length;
  const at = TABS.findIndex((t) => t[1] === active);
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!width || at < 0) return;
    const spot = (n: number) => 10 + n * each + (each - 52) / 2;
    if (!placed.current) x.value = spot(lastPill < 0 ? at : lastPill);
    x.value = withSpring(spot(at), spring.snap);
    placed.current = true;
    lastPill = at;
  }, [at, each, width, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', height: 84, backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, paddingTop: 10, paddingHorizontal: 10 }}>
      {width && at >= 0 ? <Animated.View style={[{ position: 'absolute', left: 0, top: 10, width: 52, height: 32, borderRadius: 12, backgroundColor: c.raise }, pill]} /> : null}
      {TABS.map(([to, label, icon]) => (
        <Press flex to={0.9} key={to} label={label} onPress={() => onTab(to)} style={{ alignItems: 'center', gap: 4 }}>
          <View style={{ width: 52, height: 32, alignItems: 'center', justifyContent: 'center' }}>
            <Bump value={active === label} by={1.3}><Icon n={icon} color={active === label ? c.rushText : c.mute} /></Bump>
          </View>
          <T v="xs" color={active === label ? c.rushText : c.mute}>{label}</T>
        </Press>
      ))}
    </View>
  );
}
