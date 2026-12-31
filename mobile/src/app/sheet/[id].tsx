import { useLocalSearchParams, router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { all } from '../../frame';
import { Draw } from '../../design/render';
import { Choices } from '../../design/screen';
import { rise, spring } from '../../motion';
import { useTheme } from '../../theme';

/** A question or a menu from the bottom. Drag it down, tap outside it, or go back to close it. */
export default function SheetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const y = useSharedValue(0);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const drag = Gesture.Pan().runOnJS(true).activeOffsetY(12)
    .onUpdate((e) => { y.value = Math.max(0, e.translationY); })
    .onEnd((e) => { if (e.translationY > 120 || e.velocityY > 800) close(); else y.value = withSpring(0, spring.snap); });
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const s = all[id];
  if (!s) return null;
  return (
    <Choices id={id}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={close} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(13,12,17,0.85)' }} />
        <GestureDetector gesture={drag}>
          <Animated.View entering={rise}>
            <Animated.View style={follow}>
              <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.surface }}>
                {[...s.body, ...s.foot].map((n, i) => <Draw key={i} n={n} />)}
              </SafeAreaView>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Choices>
  );
}
