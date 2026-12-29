/**
 * The app's frame: fonts, theme and the stack of screens.
 */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import { DelaGothicOne_400Regular } from '@expo-google-fonts/dela-gothic-one';
import { ZenKakuGothicNew_500Medium, ZenKakuGothicNew_700Bold, ZenKakuGothicNew_900Black } from '@expo-google-fonts/zen-kaku-gothic-new';
import { chalk, ink, Theme } from '../theme';
import { Press, T } from '../ui';

/** For trying the app: a way to jump to any screen. Not part of the product. */
function Jump() {
  const { top } = useSafeAreaInsets();
  const path = usePathname();
  if (path === '/all') return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: Math.max(0, top - 30), left: 0, right: 0, alignItems: 'center' }}>
      <Press label="All screens" onPress={() => router.push('/all' as '/')} style={{ backgroundColor: '#3D3848AA', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 }}>
        <T v="xs" color="#F7F3EA">all screens</T>
      </Press>
    </View>
  );
}

export default function Layout() {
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
  const c = light ? chalk : ink;
  if (!ready && !error) return <View style={{ flex: 1, backgroundColor: ink.bg }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaProvider>
        <Theme.Provider value={{ c, light, toggle }}>
          <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: c.bg } }}>
            <Stack.Screen name="sheet/[id]" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="all" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
          <Jump />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: veilColor }, fade]} />
        </Theme.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
