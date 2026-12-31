/**
 * Draws a screen of the design (screens.json) with native views.
 *
 * Why it exists: one renderer keeps every screen identical to the design, and gives all of them the
 * same press, entrance and fill movements without a line per screen.
 * Load-bearing: a `go` is a tap that travels; `pick` is a choice held on the screen.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Nav } from './context';
import { Dial, Field, HoldRing, Ruler, Wheel, type DialSpec, type InputSpec, type RulerSpec, type WheelSpec } from './inputs';
import { useValue } from '../store';
import { Image, Pressable, Text, useWindowDimensions, View, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { images } from './images';
import { enter, Pop, spring } from '../motion';
import { useTheme, type Colors } from '../theme';
import { Bar, Grow, Toggle } from '../ui';

export type Node = {
  v?: Record<string, any>; c?: Node[]; t?: Run[]; s?: TextLook; img?: string; svg?: string; w?: number; h?: number; color?: string;
  go?: string; back?: 1; btn?: 'drop' | 'flat'; chip?: 0 | 1; bar?: { v: number; color: string }; toggle?: boolean; rays?: 1; grow?: 1;
  pick?: { g: number; i: number; on?: 1; tick?: Node };
  input?: InputSpec; dial?: DialSpec; ruler?: RulerSpec; wheel?: WheelSpec; ring?: 1; hold?: 1;
};
type TextLook = { color: string; weight: number; size: number; font: 'head' | 'body'; lh?: number; align?: 'left' | 'center' | 'right'; nowrap?: boolean; spacing?: number };
type Run = string | { s: TextLook; t: Run[] };

/** A chosen chip turns its words the other way round. */
const Ink = createContext<string | null>(null);

const paint = (c: Colors, v: string) => (v?.[0] === '$' ? c[v.slice(1) as keyof Colors] : v);

/** A style from the design with its colour names filled in. */
function look(c: Colors, v?: Record<string, any>): Record<string, any> {
  if (!v) return {};
  const out: Record<string, any> = {};
  for (const key in v) out[key] = typeof v[key] === 'string' ? paint(c, v[key]) : v[key];
  return out;
}

const FAMILY: Record<number, string> = { 500: 'ZenKakuGothicNew_500Medium', 700: 'ZenKakuGothicNew_700Bold', 900: 'ZenKakuGothicNew_900Black' };
function words(c: Colors, s: TextLook, ink: string | null): TextStyle {
  const headFont = s.font === 'head';
  return {
    color: ink ?? paint(c, s.color),
    fontFamily: headFont ? 'DelaGothicOne_400Regular' : (FAMILY[s.weight] ?? FAMILY[500]),
    fontSize: s.size,
    // Android cuts the tops off Dela Gothic below this.
    lineHeight: Math.round(s.size * Math.max(headFont ? 1.22 : 1.3, s.lh ?? 1.4)),
    textAlign: s.align,
    letterSpacing: s.spacing,
    includeFontPadding: false,
  };
}

// The design's lifter is called Sam; once you have typed your name it is yours.
const runs = (c: Colors, list: Run[], ink: string | null, name: string): ReactNode[] =>
  list.map((r, i) => (typeof r === 'string' ? r.replace(/\bSam\b/g, name) : <Text key={i} style={words(c, r.s, ink)}>{runs(c, r.t, ink, name)}</Text>));

const BOXY = ['backgroundColor', 'borderWidth', 'borderTopWidth', 'height', 'minHeight', 'paddingTop', 'paddingBottom'];

const Tappable = Animated.createAnimatedComponent(Pressable);
/** A view that gives under the thumb: a button with an edge sinks onto it, anything else squashes. */
function Tap({ onPress, drop, style, children, label, entering }: { onPress: () => void; drop?: boolean; style: ViewStyle; children: ReactNode; label?: string; entering?: any }) {
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: drop ? [{ translateY: 3 * down.value }] : [{ scale: 1 - 0.035 * down.value }] }));
  return (
    <Tappable
      entering={entering}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => { down.value = withTiming(1, { duration: 80 }); }}
      onPressOut={() => { down.value = withSpring(0, spring.press); }}
      onPress={() => { Haptics.selectionAsync(); onPress(); }}
      style={[style, move]}
    >
      {children}
    </Tappable>
  );
}

/** The sunburst behind a win, turning once every 24 s. */
function Rays({ color, width, height }: { color: string; width: number; height: number }) {
  const turn = useSharedValue(0);
  useEffect(() => { turn.value = withRepeat(withTiming(360, { duration: 24000, easing: Easing.linear }), -1); }, [turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const size = Math.ceil(Math.hypot(width, height) * 1.2);
  const mid = size / 2;
  const at = (a: number) => `${mid + size * Math.cos(a)} ${mid + size * Math.sin(a)}`;
  const d = Array.from({ length: 14 }, (_, i) => `M${mid} ${mid}L${at((i * Math.PI) / 7)}L${at((i * Math.PI) / 7 + Math.PI / 14)}Z`).join('');
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, left: width / 2 - mid, top: height * 0.52 - mid }, style]}>
      <Svg width={size} height={size}><Path d={d} fill={color} /></Svg>
    </Animated.View>
  );
}

function Switcher({ on }: { on: boolean }) {
  const [state, setState] = useState(on);
  return <Toggle on={state} onPress={() => setState((v) => !v)} />;
}

function Words({ n, entering }: { n: Node; entering?: any }) {
  const { c } = useTheme();
  const ink = useContext(Ink);
  const [typed] = useValue('name', 'Sam');
  const v = look(c, n.v);
  const boxed = n.v && BOXY.some((k) => k in n.v!);
  const text = (
    <Text numberOfLines={n.s!.nowrap ? 1 : undefined} style={[words(c, n.s!, ink), boxed ? null : (v as TextStyle)]}>
      {runs(c, n.t!, ink, typed.trim() || 'Sam')}
    </Text>
  );
  if (boxed) return <Animated.View entering={entering} style={[{ justifyContent: 'center' }, v]}>{text}</Animated.View>;
  return entering ? <Animated.View entering={entering} style={{ alignSelf: v.alignSelf, flexGrow: v.flexGrow, flex: v.flex }}>{text}</Animated.View> : text;
}

/** A row of chips: one is chosen, and tapping another moves the choice. */
function Chips({ n, entering }: { n: Node; entering?: any }) {
  const { c } = useTheme();
  const [on, setOn] = useState(() => n.c!.findIndex((k) => k.chip === 1));
  return (
    <Animated.View entering={entering} style={look(c, n.v)}>
      {n.c!.map((k, i) => {
        const chosen = i === on;
        const v = { ...look(c, k.v), backgroundColor: chosen ? c.text : 'transparent', borderColor: chosen ? c.text : c.line };
        return (
          <Ink.Provider key={i} value={chosen ? c.bg : c.text}>
            <Tap onPress={() => setOn(i)} style={v}>{k.c!.map((x, j) => <Draw key={j} n={x} />)}</Tap>
          </Ink.Provider>
        );
      })}
    </Animated.View>
  );
}

/** Press and hold: the ring fills, and only a full ring goes on. */
function Hold({ n, entering }: { n: Node; entering?: any }) {
  const { c } = useTheme();
  const { go, hold } = useContext(Nav);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const down = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (hold) hold.value = withTiming(1, { duration: 1200, easing: Easing.linear });
    timer.current = setTimeout(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); go(n.go!); }, 1200);
  };
  const up = () => { clearTimeout(timer.current); if (hold) hold.value = withTiming(0, { duration: 200 }); };
  return (
    <Tappable entering={entering} accessibilityRole="button" accessibilityHint="Press and hold" onPressIn={down} onPressOut={up} style={look(c, n.v)}>
      {n.c!.map((k, j) => <Draw key={j} n={k} />)}
    </Tappable>
  );
}

export function Draw({ n, i, stagger }: { n: Node; i?: number; stagger?: boolean }) {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const { go, picked, pick } = useContext(Nav);
  const ink = useContext(Ink);
  const entering = stagger ? enter(i) : undefined;

  if (n.input) return <View style={n.input.bare ? { flex: 1, alignSelf: 'stretch' } : look(c, n.v)}><Field spec={n.input} /></View>;
  if (n.dial) return <Dial spec={n.dial} style={{ ...look(c, n.v), alignItems: 'center', gap: 8 }} />;
  if (n.ruler) return <Ruler spec={n.ruler} />;
  if (n.wheel) return <Wheel spec={n.wheel} />;
  if (n.ring) return <HoldRing style={look(c, n.v)} />;
  if (n.hold) return <Hold n={n} entering={entering} />;
  if (n.t) {
    if (!n.go) return <Words n={n} entering={entering} />;
    return <Tap entering={entering} onPress={() => go(n.go!, !!n.back)} style={{}}><Words n={n} /></Tap>;
  }
  if (n.svg) {
    const xml = n.svg.replace(/var\(--([a-z-]+)\)/g, (_, k: string) => paint(c, '$' + k.replace(/-(\w)/g, (__, x) => x.toUpperCase()))).replace(/currentColor/g, ink ?? paint(c, n.color!));
    const svg = <SvgXml xml={xml} width={n.w} height={n.h} />;
    return n.v ? <View style={look(c, n.v)}>{svg}</View> : svg;
  }
  if (n.img) {
    const { resizeMode, ...v } = look(c, n.v) as ImageStyle & { resizeMode?: 'cover' };
    const picture = <Image source={images[n.img]} resizeMode={resizeMode ?? 'contain'} fadeDuration={0} style={resizeMode || v.position ? v : { width: v.width, height: v.height }} />;
    // Rep and the lifters arrive with a little bounce.
    const hero = n.img.startsWith('sprites-') && !n.img.startsWith('sprites-body') && Number(v.height) >= 80;
    if (resizeMode || v.position) return picture;
    return hero ? <Pop from={0.88} style={{ marginRight: v.marginRight, marginLeft: v.marginLeft, alignSelf: v.alignSelf }}>{picture}</Pop> : <View style={{ marginRight: v.marginRight, marginLeft: v.marginLeft, alignSelf: v.alignSelf }}>{picture}</View>;
  }
  if (n.toggle !== undefined) return <Switcher on={n.toggle} />;
  if (n.bar) {
    const v = look(c, n.v);
    return (
      <View style={{ alignSelf: v.alignSelf ?? (v.width ? undefined : 'stretch'), width: v.width, flex: v.flex }}>
        <Bar v={n.bar.v} color={paint(c, n.bar.color)} h={(v.height as number) ?? 12} track={v.backgroundColor as string} />
      </View>
    );
  }
  if (n.grow) {
    const { height, ...v } = look(c, n.v);
    return <Grow h={height as number} delay={150 + (i ?? 0) * 30} style={v} />;
  }
  if (n.c && n.c.length > 1 && n.c.every((k) => k.chip !== undefined && !k.go && !k.pick)) return <Chips n={n} entering={entering} />;

  let v = look(c, n.v);
  let extra: Node | undefined;
  if (n.pick) {
    const chosen = (picked[n.pick.g] ?? (n.pick.on ? n.pick.i : -1)) === n.pick.i;
    if (n.v?.borderWidth) {
      const avatar = n.v.borderWidth === 5 || n.v.width === 169;
      v = { ...v, borderColor: chosen ? c.rush : c.line };
      if (avatar) v.borderWidth = chosen ? 5 : 2;
      else if (n.v.backgroundColor === '$surface' || n.v.backgroundColor === '$raise') v.backgroundColor = chosen ? c.raise : c.surface;
    }
    if (chosen) extra = n.pick.tick;
  }

  let kids: ReactNode[];
  if (n.rays) {
    const [burst, ...rest] = n.c!;
    const color = /fill="([^"]+)"/.exec(burst.svg!)![1];
    // The design draws a full-page burst at its own phone's height; on a taller phone it fills the page.
    const full = Number(n.v!.height) >= 700;
    if (full) v = { ...v, height: undefined, flexGrow: 1, minHeight: Math.min(600, height) };
    kids = [<Rays key="rays" color={color} width={width} height={full ? height : ((n.v!.height as number) ?? 320)} />, ...rest.map((k, j) => <Draw key={j} n={k} />)];
  } else {
    kids = (n.c ?? []).map((k, j) => <Draw key={j} n={k} i={j} stagger={false} />);
    if (extra) kids.push(<Draw key="tick" n={extra} />);
  }

  const onPress = n.go ? () => go(n.go!, !!n.back) : n.pick ? () => pick(n.pick!.g, n.pick!.i) : null;
  if (onPress) return <Tap entering={entering} drop={n.btn === 'drop'} onPress={onPress} style={v}>{kids}</Tap>;
  return <Animated.View entering={entering} style={v}>{kids}</Animated.View>;
}

/** The blocks of a page, arriving one after another. A lone wrapper hands its turn to what is in it. */
export function Page({ nodes }: { nodes: Node[] }) {
  const { c } = useTheme();
  const only = nodes.length === 1 && nodes[0].c && !nodes[0].go && !nodes[0].rays ? nodes[0] : null;
  if (only && only.c!.every((k) => k.chip === undefined)) {
    return <View style={look(c, only.v)}>{only.c!.map((k, i) => <Draw key={i} n={k} i={i} stagger />)}</View>;
  }
  return <>{nodes.map((n, i) => <Draw key={i} n={n} i={i} stagger />)}</>;
}
