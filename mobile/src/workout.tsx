/**
 * The live workout, as drawn: sets, the keypad, the rest timer, finishing and the summary.
 *
 * SAMPLE: nothing here is saved. Before this ever writes a set it must go through the same offline
 * queue as the web app (docs/v3/contracts/workout.md): a lost set is the worst thing this app can do.
 */
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { tier, useTheme } from './theme';
import { Art, Bar, Btn, Card, Glyph, Icon, IconBox, ListRow, Plate, Press, Row, Say, Scroll, T } from './ui';
import { LIFTS, Soon } from './tabs';

type SetRow = { n: string; prev: string; kg: string; reps: string; done: boolean };
type Cell = { lift: number; set: number; field: 'kg' | 'reps' } | null;

const start = (): SetRow[][] => LIFTS.map((l, i) => [
  ...(i === 0 ? [{ n: 'W', prev: '60 × 8', kg: '60', reps: '8', done: false }] : []),
  ...Array.from({ length: 3 }, (_, s) => ({ n: String(s + 1), prev: `${l.kg} × ${l.reps}`, kg: String(l.kg), reps: String(l.reps), done: false })),
]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** `onClose` hides a running workout; `onDone` throws it away once it is finished. */
export function Workout({ onClose, onDone, soon }: { onClose: () => void; onDone: () => void; soon: Soon }) {
  const { c } = useTheme();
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

  if (step === 'summary') {
    return (
      <Scroll>
        <View style={{ alignItems: 'center', backgroundColor: c.rush, borderRadius: 22, paddingTop: 16 }}><Art n="lift-6" h={300} /></View>
        <T v="d1" center>Legs: handled.</T>
        <Row>
          {([[<Icon n="timer" s={26} />, clock(elapsed), 'Time'], [<Icon n="check" s={26} />, String(done.length), 'Sets'], [<Glyph n="weight" s={26} color={c.rush} />, volume >= 1000 ? `${(volume / 1000).toFixed(1)} t` : `${volume} kg`, 'Volume']] as const).map(([i, v, l]) => (
            <Card key={l} gap={6} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 6 }}>{i}<T v="d2" numberOfLines={1} adjustsFontSizeToFit style={v.length > 5 ? { fontSize: 18 } : undefined}>{v}</T><T v="s" color={c.mute}>{l}</T></Card>
          ))}
        </Row>
        <Btn label="Back to home" onPress={onDone} />
      </Scroll>
    );
  }

  if (step === 'confirm') {
    const empty = sets.flat().length - done.length;
    return (
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0D0C11' }}>
        <View style={{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingTop: 28, gap: 16, alignItems: 'center' }}>
          <Art n="face-smirk" h={150} />
          <T v="d2" center>Done done?</T>
          <T color={c.mute} center>{`${done.length} sets ticked. ${empty} still empty, and I noticed.`}</T>
          <View style={{ alignSelf: 'stretch', gap: 12, paddingTop: 12 }}>
            <Btn label="Finish and rank me" onPress={() => setStep('summary')} />
            <Btn label="Go back" kind="line" onPress={() => setStep('log')} />
          </View>
        </View>
      </View>
    );
  }

  const box = (lift: number, set: number, field: 'kg' | 'reps', r: SetRow) => {
    const active = cell?.lift === lift && cell.set === set && cell.field === field;
    return (
      <Press flex label={`${field} set ${r.n}`} onPress={() => focus({ lift, set, field })} style={{ height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: r.done ? 'transparent' : c.raise, borderWidth: 3, borderColor: active ? c.rush : 'transparent' }}>
        <T v="black">{r[field]}</T>
      </Press>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ height: 64, paddingHorizontal: 20, justifyContent: 'space-between', backgroundColor: restEnds ? c.rush : 'transparent' }}>
        <Row style={{ width: 70 }}>
          <Press onPress={onClose} label="Leave workout"><Icon n="down" color={restEnds ? c.ink : c.text} /></Press>
          <Icon n="timer" color={restEnds ? c.ink : c.text} />
        </Row>
        <T v="d2" color={restEnds ? c.ink : c.text}>{restEnds ? `Rest ${clock(rest)}` : clock(elapsed)}</T>
        <Press onPress={() => { setCell(null); setStep('confirm'); }} style={{ width: 70, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: restEnds ? c.ink : c.text }}>
          <T v="sBlack" color={restEnds ? c.chalk : c.bg}>Finish</T>
        </Press>
      </Row>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20, gap: 16 }}>
        {LIFTS.map((l, li) => {
          if (li !== open) {
            return (
              <Card key={l.name}>
                <ListRow left={<IconBox n="dumbbell" />} title={l.name} sub={`${sets[li].filter((s) => s.done).length} of ${sets[li].length} sets`} right={<Icon n="down" s={20} color={c.mute} />} onPress={() => { setOpen(li); setCell(null); }} />
              </Card>
            );
          }
          return (
            <Card key={l.name}>
              <Row>
                <IconBox n="dumbbell" />
                <View style={{ flex: 1 }}><T v="d3">{l.name}</T><T v="s" color={c.mute}>Rest 2 min</T></View>
                <Press onPress={() => soon('Lift options')} label="Lift options"><Icon n="more" color={c.mute} w={4} /></Press>
              </Row>
              {li === 0 ? (
                <Row style={{ backgroundColor: c.raise, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
                  <Plate rank="Gold2" s={46} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Row style={{ justifyContent: 'space-between' }}><T v="sBold">Do this for Gold III</T><T v="sBlack">115 × 3</T></Row>
                    <Bar v={71} color={tier.Gold} h={10} track={c.surface} />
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
                  <Row key={si} gap={8} style={{ padding: 6, borderRadius: 16, backgroundColor: r.done ? c.doneBg : 'transparent' }}>
                    <T v="black" center style={{ width: 26 }}>{r.n}</T>
                    <T v="s" center color={c.mute} style={{ width: 62 }}>{r.prev}</T>
                    {box(li, si, 'kg', r)}
                    {box(li, si, 'reps', r)}
                    <Press label={`Done set ${r.n}`} onPress={() => tick(li, si)} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: r.done ? c.done : 'transparent', borderWidth: 2, borderColor: r.done ? c.done : c.line }}>
                      <Icon n="check" color={r.done ? c.ink : c.mute} w={3.5} />
                    </Press>
                  </Row>
                ))}
              </View>
              <Btn label="Add set" kind="line" small onPress={() => setSets((all) => all.map((rows, i) => (i === li ? [...rows, { ...rows[rows.length - 1], n: String(rows.filter((r) => r.n !== 'W').length + 1), done: false }] : rows)))} />
            </Card>
          );
        })}
        <Btn label="Add exercise" kind="line" onPress={() => soon('The exercise picker')} />
      </ScrollView>

      {cell ? (
        <View style={{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, padding: 12, gap: 8 }}>
          {[['1', '2', '3', '+2.5'], ['4', '5', '6', '−2.5'], ['7', '8', '9', 'Hide'], ['.', '0', '⌫', 'Next']].map((row) => (
            <Row key={row[0]} gap={8}>
              {row.map((k) => (
                <Press flex key={k} label={k} onPress={() => (k === 'Hide' ? setCell(null) : k === 'Next' ? focus(cell.field === 'kg' ? { ...cell, field: 'reps' } : null) : type(k))} style={{ height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'Next' ? c.rush : k.length > 1 ? c.line : c.raise }}>
                  <T v={k.length > 1 ? 'black' : 'd3'} color={k === 'Next' ? c.ink : c.text}>{k}</T>
                </Press>
              ))}
            </Row>
          ))}
        </View>
      ) : restEnds ? (
        <Row style={{ backgroundColor: c.surface, borderTopWidth: 2, borderColor: c.line, paddingHorizontal: 20, paddingVertical: 12 }}>
          <Art n="drink" h={84} />
          <View style={{ flex: 1, gap: 6 }}>
            <T v="black">Breathe. Sip. Scroll nothing.</T>
            <Row gap={8}>
              <Btn label="+30 s" kind="line" small onPress={() => setRestEnds((e) => (e ? e + 30_000 : e))} />
              <View style={{ flex: 1 }}><Btn label="Skip rest" kind="chalk" small onPress={() => setRestEnds(null)} /></View>
            </Row>
          </View>
        </Row>
      ) : null}
    </View>
  );
}
