/**
 * The design's controls, made to work: text boxes, the - and + dials, the rulers, the age wheel and
 * the hold-to-commit ring. render.tsx swaps each drawn one for these.
 */
import { useContext, useEffect, useRef, useState } from 'react';
import { FlatList, TextInput, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { Bump } from '../motion';
import { useValue } from '../store';
import { type, useTheme } from '../theme';
import { Icon, Press, Row, T } from '../ui';
import { Nav } from './context';

export type InputSpec = { value: string; hint?: string; secret?: 1; lines?: 1; bare?: 1; key: string };
export type DialSpec = { label: string; value: number; unit: string; key: string };
export type RulerSpec = { value: number; unit: string; units: string[]; key: string };
export type WheelSpec = { value: number; key: string };

/** A text box as drawn. `bare` sits inside a card the design already draws. */
export function Field({ spec, label }: { spec: InputSpec; label?: string }) {
  const { c } = useTheme();
  const [text, setText] = useValue(spec.key, spec.value);
  const [on, setOn] = useState(false);
  const kind = /email/i.test(spec.key) ? 'email-address' : /^[\d.]+$/.test(spec.value) ? 'decimal-pad' : 'default';
  return (
    <TextInput
      accessibilityLabel={label ?? spec.hint ?? spec.key}
      value={text}
      onChangeText={setText}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      placeholder={spec.hint}
      placeholderTextColor={c.mute}
      secureTextEntry={!!spec.secret}
      keyboardType={kind}
      autoCapitalize={kind === 'email-address' || spec.secret ? 'none' : 'sentences'}
      multiline={!!spec.lines}
      selectionColor={c.rush}
      style={[
        type.bold,
        { color: c.text, padding: 0, includeFontPadding: false },
        spec.bare
          ? { flex: 1, alignSelf: 'stretch', textAlignVertical: spec.lines ? 'top' : 'center' }
          : { height: 56, borderRadius: 16, backgroundColor: c.surface, borderWidth: 2, borderColor: on ? c.rush : c.line, paddingHorizontal: 16 },
      ]}
    />
  );
}

const tidy = (n: number) => String(Math.round(n * 10) / 10);

/** A number with a button each side of it. */
export function Dial({ spec, style }: { spec: DialSpec; style: object }) {
  const { c } = useTheme();
  const [value, setValue] = useValue(spec.key, spec.value);
  const by = spec.unit === 'kg' ? 2.5 : spec.unit === 'lb' ? 5 : 1;
  const step = (to: number) => { Haptics.selectionAsync(); setValue(Math.max(spec.unit ? 0 : 1, to)); };
  return (
    <View style={style}>
      <T v="sBold" color={c.mute}>{spec.label}</T>
      <Row gap={4} style={{ alignItems: 'flex-end' }}>
        <Bump value={value} by={1.12}><T v="d1" style={{ fontSize: 40, lineHeight: 50 }}>{tidy(value)}</T></Bump>
        {spec.unit ? <T v="bold" color={c.mute} style={{ marginBottom: 6 }}>{spec.unit}</T> : null}
      </Row>
      <Row gap={8}>
        {([['minus', 'Less', -by], ['plus', 'More', by]] as const).map(([icon, label, d]) => (
          <Press key={icon} label={`${label} ${spec.label}`} to={0.88} onPress={() => step(value + d)}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: c.raise, alignItems: 'center', justifyContent: 'center' }}><Icon n={icon} /></View>
          </Press>
        ))}
      </Row>
    </View>
  );
}

const TICK = 12;
const UNIT: Record<string, { per: number; min: number; max: number }> = {
  cm: { per: 1, min: 40, max: 230 }, ft: { per: 1 / 2.54, min: 16, max: 91 }, in: { per: 1 / 2.54, min: 16, max: 91 },
  kg: { per: 1, min: 30, max: 250 }, lb: { per: 2.20462, min: 66, max: 550 },
};

/** Drag the ruler; the number follows. Switching unit converts what you had. */
export function Ruler({ spec }: { spec: RulerSpec }) {
  const { c } = useTheme();
  const base = spec.units[0];
  const [value, setValue] = useValue(spec.key, spec.value);
  const [unit, setUnit] = useValue(spec.key + ':unit', base);
  const step = spec.value % 1 ? 0.1 : 1;
  const u = UNIT[unit] ?? UNIT.cm;
  const shown = Math.min(u.max, Math.max(u.min, Math.round((value * u.per) / step) * step));
  const count = Math.round((u.max - u.min) / step) + 1;
  const index = Math.round((shown - u.min) / step);
  const [width, setWidth] = useState(0);
  const at = useRef(index);
  const list = useRef<FlatList<number>>(null);
  const moved = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / TICK)));
    if (i === at.current) return;
    at.current = i;
    Haptics.selectionAsync();
    setValue((u.min + i * step) / u.per);
  };
  const label = unit === 'ft' ? `${Math.floor(shown / 12)}′${Math.round(shown % 12)}″` : step < 1 ? shown.toFixed(1) : String(shown);
  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <Row gap={8}>
        {spec.units.map((x) => (
          <Press key={x} onPress={() => setUnit(x)} style={{ height: 36, borderRadius: 18, borderWidth: 2, paddingHorizontal: 14, justifyContent: 'center', borderColor: x === unit ? c.text : c.line, backgroundColor: x === unit ? c.text : 'transparent' }}>
            <T v="sBold" color={x === unit ? c.bg : c.text}>{x}</T>
          </Press>
        ))}
      </Row>
      <Row gap={8} style={{ alignItems: 'flex-end' }}>
        <T v="d0">{label}</T>
        {unit === 'ft' ? null : <T v="d2" color={c.mute} style={{ marginBottom: 8 }}>{unit}</T>}
      </Row>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch', height: 84 }}>
        {width ? (
          <FlatList
            ref={list}
            key={unit}
            // Ticks are drawn from well before the chosen one, then it is scrolled to the middle.
            onLayout={() => { at.current = index; list.current?.scrollToOffset({ offset: index * TICK, animated: false }); }}
            horizontal
            accessibilityLabel={`${spec.key} ruler`}
            data={Array.from({ length: count }, (_, i) => i)}
            keyExtractor={String}
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={moved}
            initialScrollIndex={Math.max(0, index - 40)}
            initialNumToRender={80}
            getItemLayout={(_, i) => ({ length: TICK, offset: TICK * i, index: i })}
            contentContainerStyle={{ paddingHorizontal: width / 2 - TICK / 2, alignItems: 'flex-end' }}
            renderItem={({ item }) => (
              <View style={{ width: TICK, alignItems: 'center' }}>
                <View style={{ width: 3, borderRadius: 2, height: item % 5 === 0 ? 46 : 26, backgroundColor: c.mute }} />
              </View>
            )}
          />
        ) : null}
        <View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - 2, bottom: 0, width: 4, height: 80, borderRadius: 2, backgroundColor: c.rush }} />
      </View>
    </View>
  );
}

const SLOT = 52;
/** The age wheel: scroll until your number sits in the box. */
export function Wheel({ spec }: { spec: WheelSpec }) {
  const { c } = useTheme();
  const [value, setValue] = useValue(spec.key, spec.value);
  const min = 13;
  const start = useRef(value - min);
  return (
    <View style={{ height: SLOT * 5, alignSelf: 'center', width: 220 }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: SLOT * 2 - 10, height: SLOT + 20, left: 0, right: 0, borderRadius: 18, backgroundColor: c.surface, borderWidth: 2, borderColor: c.rush }} />
      <FlatList
        accessibilityLabel="Age"
        nestedScrollEnabled
        data={Array.from({ length: 88 }, (_, i) => i + min)}
        keyExtractor={String}
        showsVerticalScrollIndicator={false}
        snapToInterval={SLOT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        initialScrollIndex={start.current}
        getItemLayout={(_, i) => ({ length: SLOT, offset: SLOT * i, index: i })}
        contentContainerStyle={{ paddingVertical: SLOT * 2 }}
        onScroll={(e) => {
          const next = min + Math.max(0, Math.min(87, Math.round(e.nativeEvent.contentOffset.y / SLOT)));
          if (next !== value) { Haptics.selectionAsync(); setValue(next); }
        }}
        renderItem={({ item }) => (
          <View style={{ height: SLOT, alignItems: 'center', justifyContent: 'center' }}>
            {item === value ? <T v="d0" style={{ fontSize: 48, lineHeight: 58 }}>{item}</T> : <T v="d2" color={c.mute} style={{ opacity: Math.abs(item - value) > 1 ? 0.45 : 0.8 }}>{item}</T>}
          </View>
        )}
      />
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
/** The ring that fills while the button is held. */
export function HoldRing({ style }: { style: object }) {
  const { c } = useTheme();
  const { hold } = useContext(Nav);
  const length = 2 * Math.PI * 146;
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - (hold?.value ?? 0)) }));
  return (
    <View style={style}>
      <Svg width={320} height={320} viewBox="0 0 320 320">
        <Circle cx={160} cy={160} r={146} fill="none" stroke={c.raise} strokeWidth={18} />
        <AnimatedCircle cx={160} cy={160} r={146} fill="none" stroke={c.rush} strokeWidth={18} strokeLinecap="round" strokeDasharray={[length, length]} transform="rotate(-90 160 160)" animatedProps={props} />
      </Svg>
    </View>
  );
}
