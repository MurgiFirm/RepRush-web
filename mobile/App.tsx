/**
 * The app's frame: fonts, theme, the five tabs, the workout over them, and Android's back button.
 *
 * Why no navigation library: there are five tabs and one screen over them. Add react-navigation
 * when screens start opening on top of screens.
 * Load-bearing: a tab stays mounted once visited, so it keeps its scroll place and its choices and
 * its entrance plays only once. The workout stays mounted while hidden, so nothing ticked is lost.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, StatusBar, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeOutDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import { DelaGothicOne_400Regular } from '@expo-google-fonts/dela-gothic-one';
import { ZenKakuGothicNew_500Medium, ZenKakuGothicNew_700Bold, ZenKakuGothicNew_900Black } from '@expo-google-fonts/zen-kaku-gothic-new';
import { Bump, easeOut, enter, rise, sink, spring } from './src/motion';
import { chalk, ink, Theme, useTheme } from './src/theme';
import { Friends, Go, Home, Profile, Ranks, Train } from './src/tabs';
import { Workout } from './src/workout';
import { Icon, IconName, Press, Say, T, ToTop } from './src/ui';

type Tab = 'train' | 'home' | 'ranks' | 'friends' | 'profile';
const TABS: [Tab, string, IconName][] = [['train', 'Train', 'dumbbell'], ['home', 'Home', 'home'], ['ranks', 'Ranks', 'plate'], ['friends', 'Friends', 'friends'], ['profile', 'Profile', 'user']];
const SCREENS = { train: Train, home: Home, ranks: Ranks, friends: Friends, profile: Profile };

/** A tab's page, sliding in from the side you came from. */
function Pane({ active, from, children }: { active: boolean; from: number; children: ReactNode }) {
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (!active) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 240, easing: easeOut });
  }, [active, p]);
  const s = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: from * 18 * (1 - p.value) }] }));
  return <Animated.View style={[{ flex: 1, display: active ? 'flex' : 'none' }, s]}>{children}</Animated.View>;
}

/** The five tabs, with a pill that slides under the chosen one. */
function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const each = (width - 20) / TABS.length;
  const at = TABS.findIndex((t) => t[0] === tab);
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!width) return;
    const to = 10 + at * each + (each - 52) / 2;
    x.value = placed.current ? withSpring(to, spring.snap) : to;
    placed.current = true;
  }, [at, each, width, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', height: 84, backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, paddingTop: 10, paddingHorizontal: 10 }}>
      {width ? <Animated.View style={[{ position: 'absolute', left: 0, top: 10, width: 52, height: 32, borderRadius: 12, backgroundColor: c.raise }, pill]} /> : null}
      {TABS.map(([id, label, icon]) => (
        <Press flex to={0.9} key={id} label={label} onPress={() => onTab(id)} style={{ alignItems: 'center', gap: 4 }}>
          <View style={{ width: 52, height: 32, alignItems: 'center', justifyContent: 'center' }}>
            <Bump value={tab === id} by={tab === id ? 1.3 : 1}><Icon n={icon} color={tab === id ? c.rushText : c.mute} /></Bump>
          </View>
          <T v="xs" color={tab === id ? c.rushText : c.mute}>{label}</T>
        </Press>
      ))}
    </View>
  );
}

function Frame() {
  const { c, light } = useTheme();
  const { height } = useWindowDimensions();
  const [{ tab, from }, setNav] = useState<{ tab: Tab; from: number }>({ tab: 'home', from: 0 });
  const [seen, setSeen] = useState<Tab[]>(['home']);
  const [tops, setTops] = useState<Partial<Record<Tab, number>>>({});
  const [workout, setWorkout] = useState<'none' | 'open' | 'hidden'>('none');
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ending = useRef<ReturnType<typeof setTimeout>>(undefined);

  const soon = useCallback((what: string) => {
    clearTimeout(timer.current);
    setNote(what.endsWith('.') ? what : `${what}: not in the app yet. I’m on it.`);
    timer.current = setTimeout(() => setNote(null), 2500);
  }, []);

  const pick = (next: Tab) => {
    if (next === tab) return setTops((t) => ({ ...t, [next]: (t[next] ?? 0) + 1 }));
    const index = (id: Tab) => TABS.findIndex((t) => t[0] === id);
    setNav({ tab: next, from: Math.sign(index(next) - index(tab)) });
    setSeen((s) => (s.includes(next) ? s : [...s, next]));
  };

  // The workout is a sheet over the tabs: up when open, down when hidden.
  const y = useSharedValue(height);
  useEffect(() => { y.value = withTiming(workout === 'open' ? 0 : height, { duration: 320, easing: easeOut }); }, [workout, height, y]);
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  const go: Go = (to) => {
    if (to !== 'workout') return pick(to);
    clearTimeout(ending.current);
    setWorkout('open');
  };
  const finish = () => {
    pick('home');
    setWorkout('hidden');
    ending.current = setTimeout(() => setWorkout('none'), 340);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (workout === 'open') { setWorkout('hidden'); return true; }
      if (tab !== 'home') { pick('home'); return true; }
      return false;
    });
    return () => sub.remove();
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <StatusBar barStyle={light ? 'dark-content' : 'light-content'} />
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {seen.map((id) => {
          const Screen = SCREENS[id];
          return (
            <Pane key={id} active={id === tab} from={from}>
              <ToTop.Provider value={tops[id] ?? 0}><Screen go={go} soon={soon} /></ToTop.Provider>
            </Pane>
          );
        })}
      </View>
      {workout === 'hidden' && (
        <Animated.View entering={rise} exiting={sink}>
          <Press to={0.97} onPress={() => go('workout')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.rush, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 20, marginBottom: 10 }}>
            <Icon n="timer" s={28} color={c.ink} />
            <T v="d3" color={c.ink} style={{ flex: 1 }}>Workout running</T>
            <T v="black" color={c.ink}>Back to it</T>
          </Press>
        </Animated.View>
      )}
      <TabBar tab={tab} onTab={pick} />
      {workout !== 'none' && (
        <Animated.View pointerEvents={workout === 'open' ? 'auto' : 'none'} style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.bg }, sheet]}>
          <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
            <Workout soon={soon} onClose={() => setWorkout('hidden')} onDone={finish} />
          </SafeAreaView>
        </Animated.View>
      )}
      {note && (
        <Animated.View key={note} entering={enter(0)} exiting={FadeOutDown.duration(180)} pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 110 }}>
          <Say pose="face-wink" text={note} h={72} />
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [light, setLight] = useState(false);
  const [ready, error] = useFonts({ DelaGothicOne_400Regular, ZenKakuGothicNew_500Medium, ZenKakuGothicNew_700Bold, ZenKakuGothicNew_900Black });
  // A theme change fades: the old page colour sits on top and clears.
  const veil = useSharedValue(0);
  const [veilColor, setVeilColor] = useState(ink.bg);
  const fade = useAnimatedStyle(() => ({ opacity: veil.value }));
  const toggle = () => {
    setVeilColor(light ? chalk.bg : ink.bg);
    veil.value = 1;
    veil.value = withTiming(0, { duration: 350 });
    setLight((v) => !v);
  };
  if (!ready && !error) return <View style={{ flex: 1, backgroundColor: ink.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Theme.Provider value={{ c: light ? chalk : ink, light, toggle }}>
          <Frame />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: veilColor }, fade]} />
        </Theme.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
