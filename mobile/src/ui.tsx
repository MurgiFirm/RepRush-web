/**
 * The parts every screen is built from, matching the OpenPencil Components page.
 *
 * Why it exists: one card, one button, one row. A screen that draws its own is how a design drifts.
 * Load-bearing: every press goes through `Press`, which gives the squash and the haptic tick.
 */
import { useRef, type ReactNode } from 'react';
import { Animated, Image, Pressable, ScrollView, Text, View, type ImageStyle, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path, SvgXml } from 'react-native-svg';
import design from './design.json';
import { art } from './art';
import { type, useTheme } from './theme';

export type IconName = keyof typeof design.icons;

export function T({ v = 'body', color, center, style, children, ...rest }: TextProps & { v?: keyof typeof type; color?: string; center?: boolean }) {
  const { c } = useTheme();
  return <Text {...rest} style={[type[v], { color: color ?? c.text }, center && { textAlign: 'center' }, style as TextStyle]}>{children}</Text>;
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

export function Press({ onPress, style, children, label, flex }: { onPress?: () => void; style?: StyleProp<ViewStyle>; children: ReactNode; label?: string; flex?: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v === 1 ? 12 : 0 }).start();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={flex && { flex: 1 }}
      onPressIn={() => to(0.96)}
      onPressOut={() => to(1)}
      onPress={() => { Haptics.selectionAsync(); onPress?.(); }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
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
    <Press onPress={onPress} style={[{ height: small ? 40 : 56, borderRadius: small ? 12 : 16, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }, look.edge ? { borderBottomWidth: 5, borderBottomColor: look.edge } : null, style]}>
      <T v={small ? 'sBlack' : 'btn'} color={look.fg}>{label}</T>
    </Press>
  );
}

export function Card({ children, style, gap = 12, onPress }: { children: ReactNode; style?: ViewStyle; gap?: number; onPress?: () => void }) {
  const { c } = useTheme();
  const base: ViewStyle = { backgroundColor: c.surface, borderWidth: 2, borderColor: c.line, borderRadius: 18, padding: 16, gap };
  return onPress ? <Press onPress={onPress} style={[base, style]}>{children}</Press> : <View style={[base, style]}>{children}</View>;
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
  return onPress ? <Press onPress={onPress}>{inner}</Press> : inner;
}

export const Sep = () => { const { c } = useTheme(); return <View style={{ height: 2, backgroundColor: c.line }} />; };

export function Bar({ v, color, h = 12, track }: { v: number; color?: string; h?: number; track?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: track ?? c.raise, overflow: 'hidden' }}>
      <View style={{ width: `${v}%`, height: h, borderRadius: h / 2, backgroundColor: color ?? c.rush }} />
    </View>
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

export function Chips({ items, on, onPick }: { items: string[]; on: number; onPick?: (i: number) => void }) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {items.map((t, i) => (
        <Press key={t} onPress={() => onPick?.(i)} style={{ height: 36, borderRadius: 18, borderWidth: 2, borderColor: i === on ? c.text : c.line, backgroundColor: i === on ? c.text : 'transparent', paddingHorizontal: 14, justifyContent: 'center' }}>
          <T v="sBold" color={i === on ? c.bg : c.text}>{t}</T>
        </Press>
      ))}
    </ScrollView>
  );
}

export function Segmented({ items, on, onPick }: { items: string[]; on: number; onPick: (i: number) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: 14, padding: 4 }}>
      {items.map((t, i) => (
        <Press flex key={t} onPress={() => onPick(i)} style={{ height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: i === on ? c.text : 'transparent' }}>
          <T v="sBlack" color={i === on ? c.bg : c.mute}>{t}</T>
        </Press>
      ))}
    </View>
  );
}

export function Say({ pose, text, h = 104 }: { pose: keyof typeof art; text: string; h?: number }) {
  const { c } = useTheme();
  return (
    <Row gap={8}>
      <Art n={pose} h={h} />
      <Row gap={0} style={{ flex: 1 }}>
        <Svg width={12} height={20} viewBox="0 0 12 20"><Path fill={c.bub} d="M12 0V20L0 12z" /></Svg>
        <View style={{ flex: 1, backgroundColor: c.bub, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12 }}>
          <T v="bold" color={c.bubText}>{text}</T>
        </View>
      </Row>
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
  return (
    <Press onPress={onPress} label={on ? 'On' : 'Off'} style={{ width: 52, height: 32, borderRadius: 16, padding: 4, backgroundColor: on ? c.done : c.raise, alignItems: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.chalk }} />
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
        <Row gap={4}><Flame /><T v="black">12</T></Row>
        <Row gap={4}><Spark /><T v="black">840</T></Row>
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

export function Scroll({ children, gap = 20 }: { children: ReactNode; gap?: number }) {
  return <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap }}>{children}</ScrollView>;
}
