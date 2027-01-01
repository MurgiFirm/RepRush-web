/**
 * The live workout, as drawn: sets, the keypad, the rest timer, finishing and the summary.
 *
 * SAMPLE: nothing here is saved. Before this ever writes a set it must go through the same offline
 * queue as the web app (docs/v3/contracts/workout.md): a lost set is the worst thing this app can do.
 */
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { Bump, Burst, enter, glide, Land, Pop, rise, sink, spring } from './motion';
import { tier, useTheme } from './theme';
import { Art, Bar, Btn, Card, Glyph, Icon, IconBox, ListRow, Num, Plate, Press, Row, Say, T } from './ui';

// SAMPLE: the design's leg day.
const LIFTS = [
  { name: 'Back squat', kg: 110, reps: 3 },
  { name: 'Romanian deadlift', kg: 90, reps: 8 },
  { name: 'Leg press', kg: 180, reps: 10 },
  { name: 'Hip thrust', kg: 120, reps: 8 },
  { name: 'Calf raise', kg: 60, reps: 12 },
];

type SetRow = { n: string; prev: string; kg: string; reps: string; done: boolean };
type Cell = { lift: number; set: number; field: 'kg' | 'reps' } | null;

const start = (): SetRow[][] => LIFTS.map((l, i) => [
  ...(i === 0 ? [{ n: 'W', prev: '60 × 8', kg: '60', reps: '8', done: false }] : []),
  ...Array.from({ length: 3 }, (_, s) => ({ n: String(s + 1), prev: `${l.kg} × ${l.reps}`, kg: String(l.kg), reps: String(l.reps), done: false })),
]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** A number box; the value jumps when it changes and the ring fades in on the one being typed. */
function Box({ value, active, done, label, onPress }: { value: string; active: boolean; done: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  const ring = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: 160 }), [active]);
  const edge = useAnimatedStyle(() => ({ borderColor: interpolateColor(ring.value, [0, 1], ['transparent', c.rush]) }));
  return (
    <Press flex label={label} onPress={onPress}>
      <Animated.View style={[{ height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 3, backgroundColor: done ? 'transparent' : c.raise }, edge]}>
        <Bump value={value}><T v="black">{value}</T></Bump>
      </Animated.View>
    </Press>
  );
}

/** One set. Ticking it fades the row green, pops the check and throws a few sparks. */
function SetLine({ r, i, cell, onCell, onTick }: { r: SetRow; i: number; cell: 'kg' | 'reps' | null; onCell: (f: 'kg' | 'reps') => void; onTick: () => void }) {
  const { c } = useTheme();
  const on = useDerivedValue(() => withTiming(r.done ? 1 : 0, { duration: 250 }), [r.done]);
  const row = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], ['transparent', c.doneBg]) }));
  const tickBox = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], ['transparent', c.done]), borderColor: interpolateColor(on.value, [0, 1], [c.line, c.done]) }));
  return (
    <Animated.View entering={enter(i)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 16 }, row]}>
      <T v="black" center style={{ width: 26 }}>{r.n}</T>
      <T v="s" center color={c.mute} style={{ width: 62 }}>{r.prev}</T>
      <Box value={r.kg} done={r.done} active={cell === 'kg'} label={`kg set ${r.n}`} onPress={() => onCell('kg')} />
      <Box value={r.reps} done={r.done} active={cell === 'reps'} label={`reps set ${r.n}`} onPress={() => onCell('reps')} />
      <Press quiet to={0.85} label={`Done set ${r.n}`} onPress={onTick}>
        <Animated.View style={[{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2 }, tickBox]}>
          <Bump value={r.done} by={1.5}><Icon n="check" color={r.done ? c.ink : c.mute} w={3.5} /></Bump>
          {r.done ? <Burst color={c.done} reach={34} /> : null}
        </Animated.View>
      </Press>
    </Animated.View>
  );
}

/** A question from the bottom. Drag it down, or press Go back, to say no. */
function Confirm({ ticked, empty, onYes, onNo }: { ticked: number; empty: number; onYes: () => void; onNo: () => void }) {
  const { c } = useTheme();
  const y = useSharedValue(0);
  const drag = Gesture.Pan().runOnJS(true)
    .onUpdate((e) => { y.value = Math.max(0, e.translationY); })
    .onEnd((e) => { if (e.translationY > 120 || e.velocityY > 800) onNo(); else y.value = withSpring(0, spring.snap); });
  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(180)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(13,12,17,0.85)' }} />
      <GestureDetector gesture={drag}>
        <Animated.View entering={rise} exiting={sink}>
          <Animated.View style={[{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingTop: 28, gap: 16, alignItems: 'center' }, follow]}>
            <Pop delay={180} from={0.8}><Art n="face-smirk" h={150} /></Pop>
            <T v="d2" center>Done done?</T>
            <T color={c.mute} center>{`${ticked} sets ticked. ${empty} still empty, and I noticed.`}</T>
            <View style={{ alignSelf: 'stretch', gap: 12, paddingTop: 12 }}>
              <Btn label="Finish and rank me" onPress={onYes} />
              <Btn label="Go back" kind="line" onPress={onNo} />
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** The sunburst behind a win, turning once every 24 s. */
function Rays({ color }: { color: string }) {
  const turn = useSharedValue(0);
  useEffect(() => { turn.value = withRepeat(withTiming(360, { duration: 24000, easing: Easing.linear }), -1); }, [turn]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const wedges = Array.from({ length: 14 }, (_, i) => {
    const a = (i * Math.PI) / 7, b = a + Math.PI / 14;
    return `M300 300L${300 + 420 * Math.cos(a)} ${300 + 420 * Math.sin(a)}L${300 + 420 * Math.cos(b)} ${300 + 420 * Math.sin(b)}Z`;
  }).join('');
  return (
    <Animated.View style={[{ position: 'absolute', width: 600, height: 600, top: -130 }, s]}>
      <Svg width={600} height={600}><Path d={wedges} fill={color} /></Svg>
    </Animated.View>
  );
}

function Summary({ seconds, sets, volume, onDone }: { seconds: number; sets: number; volume: number; onDone: () => void }) {
  const { c } = useTheme();
  useEffect(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }, []);
  const stats = [
    { icon: <Icon n="timer" s={26} />, to: seconds, f: (n: number) => clock(Math.round(n)), label: 'Time' },
    { icon: <Icon n="check" s={26} />, to: sets, f: (n: number) => String(Math.round(n)), label: 'Sets' },
    { icon: <Glyph n="weight" s={26} color={c.rush} />, to: volume, f: (n: number) => (volume >= 1000 ? `${(n / 1000).toFixed(1)} t` : `${Math.round(n)} kg`), label: 'Volume' },
  ];
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
      <Animated.View entering={enter(0)} style={{ height: 320, alignItems: 'center', justifyContent: 'flex-end', backgroundColor: c.rush, borderRadius: 22, overflow: 'hidden' }}>
        <Rays color="#E22B4C" />
        <Land><Art n="lift-6" h={300} /></Land>
      </Animated.View>
      <Animated.View entering={enter(0, 300)}><T v="d1" center>Legs: handled.</T></Animated.View>
      <Row>
        {stats.map((s, i) => (
          <Animated.View key={s.label} entering={enter(0, 420 + i * 160)} style={{ flex: 1 }}>
            <Card gap={6} style={{ alignItems: 'center', paddingHorizontal: 6 }}>
              {s.icon}
              <Num v="d2" to={s.to} f={s.f} numberOfLines={1} adjustsFontSizeToFit style={s.f(s.to).length > 5 ? { fontSize: 18 } : undefined} />
              <T v="s" color={c.mute}>{s.label}</T>
            </Card>
          </Animated.View>
        ))}
      </Row>
      <Animated.View entering={enter(0, 950)}><Btn label="See my ranks" onPress={onDone} /></Animated.View>
    </ScrollView>
  );
}

/** `onClose` asks about leaving a running workout; `onDone` moves on once it is finished. */
export function Workout({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { c } = useTheme();
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(t);
  }, [note]);
  const soon = (what: string) => setNote(what);
  const less = useReducedMotion();
  const [sets, setSets] = useState(start);
  const [open, setOpen] = useState(0);
  const [cell, setCell] = useState<Cell>(null);
  const [fresh, setFresh] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [restEnds, setRestEnds] = useState<number | null>(null);
  const [step, setStep] = useState<'log' | 'confirm' | 'summary'>('log');
  const [began] = useState(Date.now);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - began) / 1000));
      setRestEnds((e) => {
        if (e && Date.now() >= e) { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); return null; }
        return e;
      });
    }, 250);
    return () => clearInterval(id);
  }, [began]);

  const rest = restEnds ? Math.max(0, Math.ceil((restEnds - Date.now()) / 1000)) : 0;
  const ending = restEnds !== null && rest <= 3;
  useEffect(() => { if (ending) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }, [ending, rest]);
  const resting = useDerivedValue(() => withTiming(restEnds ? 1 : 0, { duration: 300 }), [restEnds !== null]);
  const headColor = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(resting.value, [0, 1], [c.bg, c.rush]) }));

  const patch = (lift: number, set: number, p: Partial<SetRow>) => setSets((all) => all.map((rows, i) => (i === lift ? rows.map((r, j) => (j === set ? { ...r, ...p } : r)) : rows)));
  const done = sets.flat().filter((s) => s.done);
  const volume = done.reduce((t, s) => t + Number(s.kg || 0) * Number(s.reps || 0), 0);

  const tick = (lift: number, set: number) => {
    const r = sets[lift][set];
    if (!r.done && !(Number(r.reps) > 0)) return soon('Add your reps first.');
    patch(lift, set, { done: !r.done });
    if (!r.done) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setRestEnds(Date.now() + 120_000); }
  };

  const type = (key: string) => {
    if (!cell) return;
    const value = sets[cell.lift][cell.set][cell.field];
    let next = value;
    if (key === '⌫') next = value.slice(0, -1);
    else if (key === '+2.5' || key === '−2.5') next = String(Math.max(0, (Number(value) || 0) + (key === '+2.5' ? 2.5 : -2.5)));
    else if (key === '.') next = cell.field === 'kg' && !value.includes('.') ? `${fresh ? '0' : value}.` : value;
    else next = ((fresh ? '' : value) + key).slice(0, cell.field === 'kg' ? 6 : 3);
    patch(cell.lift, cell.set, { [cell.field]: next });
    setFresh(false);
  };
  const focus = (next: Cell) => { setCell(next); setFresh(true); };

  if (step === 'summary') return <Summary seconds={elapsed} sets={done.length} volume={volume} onDone={onDone} />;

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', height: 64, paddingHorizontal: 20, justifyContent: 'space-between' }, headColor]}>
        <Row style={{ width: 70 }}>
          <Press onPress={onClose} label="Leave workout"><Icon n="down" color={restEnds ? c.ink : c.text} /></Press>
          <Bump value={restEnds} by={1.35}><Icon n="timer" color={restEnds ? c.ink : c.text} /></Bump>
        </Row>
        <Bump value={ending ? rest : 0} by={1.15}><T v="d2" color={restEnds ? c.ink : c.text}>{restEnds ? `Rest ${clock(rest)}` : clock(elapsed)}</T></Bump>
        <Press onPress={() => { setCell(null); setStep('confirm'); }} style={{ width: 70, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: restEnds ? c.ink : c.text }}>
          <T v="sBlack" color={restEnds ? c.chalk : c.bg}>Finish</T>
        </Press>
      </Animated.View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, gap: 16 }}>
        {LIFTS.map((l, li) => {
          const count = sets[li].filter((s) => s.done).length;
          return (
            <Animated.View key={l.name} entering={enter(li)}>
              <Card>
                {li !== open ? (
                  <Animated.View key="closed" entering={FadeIn.duration(180)}>
                    <ListRow left={<IconBox n="dumbbell" />} title={l.name} sub={`${count} of ${sets[li].length} sets`} right={<Icon n="down" s={20} color={c.mute} />} onPress={() => { glide(less); setOpen(li); setCell(null); }} />
                  </Animated.View>
                ) : (
                  <Animated.View key="open" entering={FadeIn.duration(220)} style={{ gap: 12 }}>
                    <Row>
                      <IconBox n="dumbbell" />
                      <View style={{ flex: 1 }}><T v="d3">{l.name}</T><T v="s" color={c.mute}>Rest 2 min</T></View>
                      <Press onPress={() => router.push('/sheet/exmenu' as '/')} label="Lift options"><Icon n="more" color={c.mute} w={4} /></Press>
                    </Row>
                    {li === 0 ? (
                      <Row style={{ backgroundColor: c.raise, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
                        <Pop turn={-30} delay={120}><Plate rank="Gold2" s={46} /></Pop>
                        <View style={{ flex: 1, gap: 6 }}>
                          <Row style={{ justifyContent: 'space-between' }}><T v="sBold">Do this for Gold III</T><T v="sBlack">115 × 3</T></Row>
                          <Bar v={Math.min(100, 71 + count * 8)} color={tier.Gold} h={10} track={c.surface} />
                        </View>
                      </Row>
                    ) : null}
                    <Row gap={8} style={{ paddingHorizontal: 6 }}>
                      <T v="xs" center color={c.mute} style={{ width: 26 }}>Set</T>
                      <T v="xs" center color={c.mute} style={{ width: 62 }}>Last</T>
                      <T v="xs" center color={c.mute} style={{ flex: 1 }}>kg</T>
                      <T v="xs" center color={c.mute} style={{ flex: 1 }}>Reps</T>
                      <T v="xs" center color={c.mute} style={{ width: 44 }}>Done</T>
                    </Row>
                    <View style={{ gap: 4 }}>
                      {sets[li].map((r, si) => (
                        <SetLine key={si} r={r} i={si} cell={cell?.lift === li && cell.set === si ? cell.field : null} onCell={(field) => focus({ lift: li, set: si, field })} onTick={() => tick(li, si)} />
                      ))}
                    </View>
                    <Btn label="Add set" kind="line" small onPress={() => { glide(less); setSets((all) => all.map((rows, i) => (i === li ? [...rows, { ...rows[rows.length - 1], n: String(rows.filter((r) => r.n !== 'W').length + 1), done: false }] : rows))); }} />
                  </Animated.View>
                )}
              </Card>
            </Animated.View>
          );
        })}
        <Btn label="Add exercise" kind="line" onPress={() => router.push('/s/picker' as '/')} />
      </ScrollView>

      {cell ? (
        <Animated.View key="keys" entering={rise} exiting={sink} style={{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, padding: 12, gap: 8 }}>
          {[['1', '2', '3', '+2.5'], ['4', '5', '6', '−2.5'], ['7', '8', '9', 'Hide'], ['.', '0', '⌫', 'Next']].map((row) => (
            <Row key={row[0]} gap={8}>
              {row.map((k) => (
                <Press flex to={0.9} key={k} label={k} onPress={() => (k === 'Hide' ? setCell(null) : k === 'Next' ? focus(cell.field === 'kg' ? { ...cell, field: 'reps' } : null) : type(k))} style={{ height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'Next' ? c.rush : k.length > 1 ? c.line : c.raise }}>
                  <T v={k.length > 1 ? 'black' : 'd3'} color={k === 'Next' ? c.ink : c.text}>{k}</T>
                </Press>
              ))}
            </Row>
          ))}
        </Animated.View>
      ) : restEnds ? (
        <Animated.View key="rest" entering={rise} exiting={sink}>
          <Row style={{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, paddingHorizontal: 20, paddingVertical: 12 }}>
            <Pop from={0.7} delay={150}><Art n="drink" h={84} /></Pop>
            <View style={{ flex: 1, gap: 6 }}>
              <T v="black">Breathe. Sip. Scroll nothing.</T>
              <Row gap={8}>
                <Btn label="+30 s" kind="line" small onPress={() => setRestEnds((e) => (e ? e + 30_000 : e))} />
                <View style={{ flex: 1 }}><Btn label="Skip rest" kind="chalk" small onPress={() => setRestEnds(null)} /></View>
              </Row>
            </View>
          </Row>
        </Animated.View>
      ) : null}

      {note ? (
        <Animated.View key={note} entering={enter(0)} exiting={FadeOut.duration(180)} pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 110 }}>
          <Say pose="face-wink" text={note} h={72} />
        </Animated.View>
      ) : null}

      {step === 'confirm' ? <Confirm ticked={done.length} empty={sets.flat().length - done.length} onYes={() => setStep('summary')} onNo={() => setStep('log')} /> : null}
    </View>
  );
}
