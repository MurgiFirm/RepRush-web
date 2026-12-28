/**
 * The app's frame: fonts, theme, the five tabs, the workout on top, and Android's back button.
 *
 * Why no navigation library: there are five tabs and one screen over them. Add react-navigation
 * when screens start opening on top of screens.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { DelaGothicOne_400Regular } from '@expo-google-fonts/dela-gothic-one';
import { ZenKakuGothicNew_500Medium, ZenKakuGothicNew_700Bold, ZenKakuGothicNew_900Black } from '@expo-google-fonts/zen-kaku-gothic-new';
import { chalk, ink, Theme, useTheme } from './src/theme';
import { Friends, Go, Home, Profile, Ranks, Train } from './src/tabs';
import { Workout } from './src/workout';
import { Icon, IconName, Press, Say, T } from './src/ui';

type Tab = 'train' | 'home' | 'ranks' | 'friends' | 'profile';
const TABS: [Tab, string, IconName][] = [['train', 'Train', 'dumbbell'], ['home', 'Home', 'home'], ['ranks', 'Ranks', 'plate'], ['friends', 'Friends', 'friends'], ['profile', 'Profile', 'user']];
const SCREENS = { train: Train, home: Home, ranks: Ranks, friends: Friends, profile: Profile };

function Frame() {
  const { c, light } = useTheme();
  const [tab, setTab] = useState<Tab>('home');
  const [workout, setWorkout] = useState<'none' | 'open' | 'hidden'>('none');
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const soon = useCallback((what: string) => {
    clearTimeout(timer.current);
    setNote(what.endsWith('.') ? what : `${what}: not in the app yet. I’m on it.`);
    timer.current = setTimeout(() => setNote(null), 2500);
  }, []);
  const go: Go = (to) => (to === 'workout' ? setWorkout('open') : setTab(to));

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (workout === 'open') { setWorkout('hidden'); return true; }
      if (tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [tab, workout]);

  const Screen = SCREENS[tab];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <StatusBar barStyle={light ? 'dark-content' : 'light-content'} />
      {/* The workout stays mounted while hidden, so leaving it never loses what was ticked. */}
      {workout !== 'none' && (
        <View style={{ flex: 1, display: workout === 'open' ? 'flex' : 'none' }}>
          <Workout soon={soon} onClose={() => setWorkout('hidden')} onDone={() => { setWorkout('none'); setTab('home'); }} />
        </View>
      )}
      {workout !== 'open' && (
        <>
          <View style={{ flex: 1 }}><Screen go={go} soon={soon} /></View>
          {workout === 'hidden' && (
            <Press onPress={() => setWorkout('open')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.rush, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, marginHorizontal: 20, marginBottom: 10 }}>
              <Icon n="timer" s={28} color={c.ink} />
              <T v="d3" color={c.ink} style={{ flex: 1 }}>Workout running</T>
              <T v="black" color={c.ink}>Back to it</T>
            </Press>
          )}
          <View style={{ flexDirection: 'row', height: 84, backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, paddingTop: 10, paddingHorizontal: 10 }}>
            {TABS.map(([id, label, icon]) => (
              <Press flex key={id} label={label} onPress={() => setTab(id)} style={{ alignItems: 'center', gap: 4 }}>
                <View style={{ width: 52, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === id ? c.raise : 'transparent' }}>
                  <Icon n={icon} color={tab === id ? c.rushText : c.mute} />
                </View>
                <T v="xs" color={tab === id ? c.rushText : c.mute}>{label}</T>
              </Press>
            ))}
          </View>
        </>
      )}
      {note && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 110 }}>
          <Say pose="face-wink" text={note} h={72} />
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  const [light, setLight] = useState(false);
  const [ready, error] = useFonts({ DelaGothicOne_400Regular, ZenKakuGothicNew_500Medium, ZenKakuGothicNew_700Bold, ZenKakuGothicNew_900Black });
  if (!ready && !error) return <View style={{ flex: 1, backgroundColor: ink.bg }} />;
  return (
    <SafeAreaProvider>
      <Theme.Provider value={{ c: light ? chalk : ink, light, toggle: () => setLight((v) => !v) }}>
        <Frame />
      </Theme.Provider>
    </SafeAreaProvider>
  );
}
