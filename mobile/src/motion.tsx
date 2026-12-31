/**
 * Every movement in the app, by name. The list and numbers are docs/v3/MOTION.md, shared with the web.
 *
 * Why it exists: a screen says what a thing is doing (pop, rise, fill), never how long or how bouncy.
 * Load-bearing: animations run on the UI thread (Reanimated), and every one of them follows the
 * phone's "remove animations" setting by itself, so nothing is ever missing for that person.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LayoutAnimation, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, FadeInDown, SlideInDown, SlideOutDown, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';

export const spring = {
  press: { stiffness: 500, damping: 28, mass: 1 },
  pop: { stiffness: 300, damping: 24, mass: 1 },
  snap: { stiffness: 420, damping: 34, mass: 1 },
};
export const easeOut = Easing.out(Easing.cubic);
const riseEase = Easing.bezier(0.32, 0.72, 0, 1);

/** Entrances run on the phone only: in a browser (used to check layout) they misplace blocks. */
const onPhone = Platform.OS !== 'web';

/** A page or a row arriving: 10 px up and in, 40 ms apart, the first six only. */
export const enter = (i = 0, after = 0) => !onPhone ? undefined : FadeInDown.duration(220).delay(after + 40 * Math.min(i, 5)).withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] });
export const rise = onPhone ? SlideInDown.duration(280).easing(riseEase) : undefined;
export const sink = onPhone ? SlideOutDown.duration(200) : undefined;

/** Call just before a change that moves things (open a lift, add a set): they glide instead of jumping. */
export function glide(less: boolean) {
  if (onPhone && !less) LayoutAnimation.configureNext({ duration: 260, create: { type: 'easeInEaseOut', property: 'opacity' }, update: { type: 'spring', springDamping: 0.85 }, delete: { type: 'easeInEaseOut', property: 'opacity', duration: 150 } });
}

/** A plate, medal, tick or Rep popping in, with an optional small turn. */
export function Pop({ children, from = 0.6, turn = 0, delay = 0, style }: { children: ReactNode; from?: number; turn?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withSpring(1, spring.pop)); }, [p, delay]);
  const s = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 2), transform: [{ scale: from + (1 - from) * p.value }, { rotate: `${turn * (1 - p.value)}deg` }] }));
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

/** Rep dropping in on a win, with a squash from her feet. */
export function Land({ children }: { children: ReactNode }) {
  const y = useSharedValue(-40);
  const squash = useSharedValue(1);
  useEffect(() => {
    y.value = withTiming(0, { duration: 270, easing: Easing.in(Easing.quad) });
    squash.value = withDelay(270, withSequence(withTiming(0.92, { duration: 90 }), withSpring(1, spring.press)));
  }, [y, squash]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scaleY: squash.value }] }));
  return <Animated.View style={[{ transformOrigin: 'bottom' }, s]}>{children}</Animated.View>;
}

/** Gives its child one little jump each time `value` changes (not the first time). */
export function Bump({ value, children, by = 1.22, style }: { value: unknown; children: ReactNode; by?: number; style?: StyleProp<ViewStyle> }) {
  const k = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    k.value = withSequence(withTiming(by, { duration: 80 }), withSpring(1, spring.press));
  }, [value, by, k]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: k.value }] }));
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

/** A number that runs up to its value, and on to a new one when it changes. */
export function useCount(to: number, ms = 600, delay = 120): number {
  const less = useReducedMotion();
  const [v, setV] = useState(less ? to : 0);
  const at = useRef(less ? to : 0);
  useEffect(() => {
    if (less) { setV(to); return; }
    const start = at.current;
    const t0 = Date.now() + delay;
    let raf = 0;
    const step = () => {
      const k = Math.max(0, Math.min(1, (Date.now() - t0) / ms));
      at.current = start + (to - start) * (1 - Math.pow(1 - k, 3));
      setV(at.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay, less]);
  return v;
}

/** A few pieces flying out from the middle of whatever holds it. Mount it to fire it once. */
export function Burst({ color, size = 6, reach = 30 }: { color: string; size?: number; reach?: number }) {
  return <>{[0, 1, 2, 3, 4, 5, 6].map((i) => <Bit key={i} angle={(i / 7) * Math.PI * 2 - Math.PI / 2} color={color} size={size} reach={reach} />)}</>;
}
function Bit({ angle, color, size, reach }: { angle: number; color: string; size: number; reach: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: 450, easing: easeOut }); }, [p]);
  const s = useAnimatedStyle(() => ({ opacity: p.value === 0 ? 0 : 1 - p.value, transform: [{ translateX: Math.cos(angle) * reach * p.value }, { translateY: Math.sin(angle) * reach * p.value }, { scale: 1 - p.value * 0.5 }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: '50%', top: '50%', marginLeft: -size / 2, marginTop: -size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: color }, s]} />;
}
