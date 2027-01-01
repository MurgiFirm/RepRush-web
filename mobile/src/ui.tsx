/**
 * The parts every screen is built from, matching the OpenPencil Components page.
 *
 * Why it exists: one card, one button, one row. A screen that draws its own is how a design drifts.
 * Load-bearing: every press goes through `Press`, which gives the movement and the haptic tick, and
 * `Scroll` brings its blocks in one after another, so a screen gets both without asking.
 */
import { Children, createContext, Fragment, isValidElement, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View, type ImageStyle, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInLeft, interpolateColor, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Path, SvgXml } from 'react-native-svg';
import design from './design.json';
import { art } from './art';
import { Bump, easeOut, enter, Pop, spring, useCount } from './motion';
import { type, useTheme } from './theme';

export type IconName = keyof typeof design.icons;

export function T({ v = 'body', color, center, style, children, ...rest }: TextProps & { v?: keyof typeof type; color?: string; center?: boolean }) {
  const { c } = useTheme();
  return <Text {...rest} style={[type[v], { color: color ?? c.text }, center && { textAlign: 'center' }, style as TextStyle]}>{children}</Text>;
}

/** A number that counts up, written the way the screen wants it. */
export function Num({ to, f = (n) => String(Math.round(n)), ...rest }: { to: number; f?: (n: number) => string } & Omit<Parameters<typeof T>[0], 'children'>) {
  return <T {...rest}>{f(useCount(to))}</T>;
}

export function Icon({ n, s = 24, color, w = 2.4 }: { n: IconName; s?: number; color?: string; w?: number }) {
  const { c } = useTheme();
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24" fill="none">
      <Path d={design.icons[n]} stroke={color ?? c.text} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
export const Glyph = ({ n, s = 24, color }: { n: keyof typeof design.glyph; s?: number; color: string }) => (
  <Svg width={s} height={s} viewBox="0 0 512 512"><Path fill={color} d={design.glyph[n]} /></Svg>
);
export const Flame = ({ s = 22 }: { s?: number }) => <SvgXml xml={design.flame} width={s} height={s} />;
export const Spark = ({ s = 20 }: { s?: number }) => <SvgXml xml={design.spark} width={s} height={s} />;
export const Plate = ({ rank, s = 48 }: { rank: string; s?: number }) => <SvgXml xml={design.plates[rank as keyof typeof design.plates]} width={s} height={s} />;

/** A picture at a given height, keeping its own shape. */
export function Art({ n, h, style }: { n: keyof typeof art; h: number; style?: ImageStyle }) {
  return <Image source={art[n].src} style={[{ height: h, width: h * art[n].ratio }, style]} fadeDuration={0} />;
}

/** `drop` sinks a button onto its edge; everything else squashes to `to`. */
export function Press({ onPress, style, children, label, flex, drop, to = 0.96, quiet }: { onPress?: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; label?: string; flex?: boolean; drop?: boolean; to?: number; quiet?: boolean }) {
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: drop ? [{ translateY: 3 * down.value }] : [{ scale: 1 - (1 - to) * down.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={flex && { flex: 1 }}
      onPressIn={() => { down.value = withTiming(1, { duration: 80 }); }}
      onPressOut={() => { down.value = withSpring(0, spring.press); }}
      onPress={() => { if (!quiet) Haptics.selectionAsync(); onPress?.(); }}
    >
      <Animated.View style={[style, move]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Btn({ label, kind = 'rush', onPress, small, style }: { label: string; kind?: 'rush' | 'chalk' | 'line' | 'dark'; onPress?: () => void; small?: boolean; style?: ViewStyle }) {
  const { c } = useTheme();
  const look = {
    rush: { bg: c.rush, fg: c.ink, edge: c.rushEdge }, chalk: { bg: c.chalk, fg: c.ink, edge: c.chalkEdge },
    line: { bg: c.line, fg: c.text, edge: undefined }, dark: { bg: c.ink, fg: c.chalk, edge: undefined },
  }[kind];
  return (
    <Press drop={!!look.edge && !small} onPress={onPress} style={[{ height: small ? 40 : 56, borderRadius: small ? 12 : 16, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }, look.edge ? { borderBottomWidth: 5, borderBottomColor: look.edge } : null, style]}>
      <T v={small ? 'sBlack' : 'btn'} color={look.fg}>{label}</T>
    </Press>
  );
}

export function Card({ children, style, gap = 12, onPress }: { children: ReactNode; style?: ViewStyle; gap?: number; onPress?: () => void }) {
  const { c } = useTheme();
  const base: ViewStyle = { backgroundColor: c.surface, borderWidth: 2, borderColor: c.line, borderRadius: 18, padding: 16, gap };
  return onPress ? <Press to={0.98} onPress={onPress} style={[base, style]}>{children}</Press> : <View style={[base, style]}>{children}</View>;
}

export const Row = ({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: ViewStyle }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
);

export function IconBox({ n, color, bg }: { n: IconName; color?: string; bg?: string }) {
  const { c } = useTheme();
  return <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: bg ?? c.raise, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} s={22} color={color} /></View>;
}

export function ListRow({ left, title, sub, right, onPress }: { left?: ReactNode; title: string; sub?: string; right?: ReactNode; onPress?: () => void }) {
  const { c } = useTheme();
  const inner = (
    <Row style={{ minHeight: 52 }}>
      {left}
      <View style={{ flex: 1 }}>
        <T v="bold">{title}</T>
        {sub ? <T v="s" color={c.mute}>{sub}</T> : null}
      </View>
      {right ?? <Icon n="next" s={20} color={c.mute} />}
    </Row>
  );
  return onPress ? <Press to={0.98} onPress={onPress}>{inner}</Press> : inner;
}

export const Sep = () => { const { c } = useTheme(); return <View style={{ height: 2, backgroundColor: c.line }} />; };

/** Fills from empty the first time it is seen, then springs to each new value. */
export function Bar({ v, color, h = 12, track }: { v: number; color?: string; h?: number; track?: string }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  const seen = useRef(false);
  useEffect(() => {
    p.value = seen.current ? withSpring(v, spring.snap) : withDelay(120, withTiming(v, { duration: 600, easing: easeOut }));
    seen.current = true;
  }, [v, p]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, p.value)}%` }));
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: track ?? c.raise, overflow: 'hidden' }}>
      <Animated.View style={[{ height: h, borderRadius: h / 2, backgroundColor: color ?? c.rush }, fill]} />
    </View>
  );
}

/** A column that grows up from the floor. */
export function Grow({ h, delay = 0, style }: { h: number; delay?: number; style?: ViewStyle }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withSpring(h, spring.pop)); }, [h, delay, p]);
  const s = useAnimatedStyle(() => ({ height: Math.max(0, p.value) }));
  return <Animated.View style={[style, s]} />;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** The half-circle of a goal, drawing itself. */
export function Gauge({ v }: { v: number }) {
  const { c } = useTheme();
  const length = Math.PI * 48;
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(120, withTiming(v / 100, { duration: 600, easing: easeOut })); }, [v, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  return (
    <Svg width={120} height={67} viewBox="0 0 120 67" fill="none">
      <Path d="M12 60A48 48 0 0 1 108 60" stroke={c.raise} strokeWidth={13} strokeLinecap="round" />
      <AnimatedPath d="M12 60A48 48 0 0 1 108 60" stroke={c.rush} strokeWidth={13} strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={props} />
    </Svg>
  );
}

export function Head({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <T v="d3">{title}</T>
      {action ? <Press onPress={onAction}><T v="sBold" color={c.rushText}>{action}</T></Press> : null}
    </Row>
  );
}

/** 0 to 1 as something turns on and off, on the snap spring. */
const useOn = (on: boolean) => useDerivedValue(() => withSpring(on ? 1 : 0, spring.snap), [on]);

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const p = useOn(on);
  const box = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], ['transparent', c.text]), borderColor: interpolateColor(p.value, [0, 1], [c.line, c.text]) }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(p.value, [0, 1], [c.text, c.bg]) }));
  return (
    <Press onPress={onPress}>
      <Animated.View style={[{ height: 36, borderRadius: 18, borderWidth: 2, paddingHorizontal: 14, justifyContent: 'center' }, box]}>
        <Animated.Text style={[type.sBold, ink]}>{label}</Animated.Text>
      </Animated.View>
    </Press>
  );
}

export function Chips({ items, on, onPick }: { items: string[]; on: number; onPick?: (i: number) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {items.map((t, i) => <Chip key={t} label={t} on={i === on} onPress={() => onPick?.(i)} />)}
    </ScrollView>
  );
}

/** The chosen one sits on a thumb that slides to it. */
export function Segmented({ items, on, onPick }: { items: string[]; on: number; onPick: (i: number) => void }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const each = width ? (width - 8) / items.length : 0;
  const x = useSharedValue(0);
  useEffect(() => { x.value = withSpring(on * each, spring.snap); }, [on, each, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: 14, padding: 4 }}>
      {each ? <Animated.View style={[{ position: 'absolute', left: 4, top: 4, width: each, height: 38, borderRadius: 11, backgroundColor: c.text }, thumb]} /> : null}
      {items.map((t, i) => (
        <Press flex key={t} onPress={() => onPick(i)} style={{ height: 38, alignItems: 'center', justifyContent: 'center' }}>
          <T v="sBlack" color={i === on ? c.bg : c.mute}>{t}</T>
        </Press>
      ))}
    </View>
  );
}

/** Rep pops in, then her bubble slides out from her. */
export function Say({ pose, text, h = 104 }: { pose: keyof typeof art; text: string; h?: number }) {
  const { c } = useTheme();
  return (
    <Row gap={8}>
      <Pop from={0.85}><Art n={pose} h={h} /></Pop>
      <Animated.View entering={FadeInLeft.delay(160).duration(240).withInitialValues({ opacity: 0, transform: [{ translateX: -12 }] })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
        <Svg width={12} height={20} viewBox="0 0 12 20"><Path fill={c.bub} d="M12 0V20L0 12z" /></Svg>
        <View style={{ flex: 1, backgroundColor: c.bub, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12 }}>
          <T v="bold" color={c.bubText}>{text}</T>
        </View>
      </Animated.View>
    </Row>
  );
}

export function Avatar({ n, s = 44, bg }: { n: keyof typeof art; s?: number; bg: string }) {
  return (
    <View style={{ width: s, height: s, borderRadius: s * 0.32, backgroundColor: bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
      <Art n={n} h={Math.round(s * 0.92)} />
    </View>
  );
}

export function Toggle({ on, onPress }: { on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const p = useOn(on);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [c.raise, c.done]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: 20 * p.value }] }));
  return (
    <Press onPress={onPress} label={on ? 'On' : 'Off'} to={0.93}>
      <Animated.View style={[{ width: 52, height: 32, borderRadius: 16, padding: 4 }, track]}>
        <Animated.View style={[{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.chalk }, knob]} />
      </Animated.View>
    </Press>
  );
}

/** The header of the tab screens: who you are, streak, Spark, and one button. */
export function TopBar({ icon, onIcon, onMe }: { icon: IconName; onIcon: () => void; onMe: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ height: 56, paddingHorizontal: 20, justifyContent: 'space-between' }}>
      <Press onPress={onMe}>
        <Row gap={8}>
          <Avatar n="av-dev" s={40} bg="#FFD9B8" />
          <View style={{ gap: 4 }}>
            <T v="sBlack">Lv.12</T>
            <View style={{ width: 72 }}><Bar v={62} h={6} /></View>
          </View>
        </Row>
      </Press>
      <Row gap={16}>
        <Row gap={4}><Pop delay={150} turn={-20}><Flame /></Pop><Num v="black" to={12} /></Row>
        <Row gap={4}><Pop delay={220} turn={90}><Spark /></Pop><Num v="black" to={840} /></Row>
        <Press onPress={onIcon} label={icon === 'bell' ? 'Notifications' : 'Help'}><IconBox n={icon} /></Press>
      </Row>
    </Row>
  );
}

export function BackBar({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <Row style={{ height: 56, paddingHorizontal: 20, justifyContent: 'space-between' }}>
      <Press onPress={onBack} label="Back"><IconBox n="back" /></Press>
      <T v="d3">{title}</T>
      {right ?? <View style={{ width: 44 }} />}
    </Row>
  );
}

/** Goes up by one each time the person taps the tab they are already on. */
export const ToTop = createContext(0);

const blocks = (children: ReactNode): ReactNode[] =>
  Children.toArray(children).flatMap((c) => (isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment ? blocks(c.props.children) : [c]));

/** A page: its blocks arrive one after another. Change `k` to bring new content in the same way. */
export function Scroll({ children, gap = 20, k = '' }: { children: ReactNode; gap?: number; k?: string | number }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const top = useContext(ToTop);
  useEffect(() => { if (top) ref.current?.scrollTo({ y: 0, animated: true }); }, [top]);
  return (
    <ScrollView ref={ref} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap }}>
      {blocks(children).map((child, i) => <Animated.View key={`${k}-${i}`} entering={enter(i)}>{child}</Animated.View>)}
    </ScrollView>
  );
}

export { Bump };
