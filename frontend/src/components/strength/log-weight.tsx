'use client';
/**
 * Logging a bodyweight, in three taps and with no signal.
 *
 * Load-bearing: `queueBodyWeight` is the only way a bodyweight is written. The
 * profile's health endpoint would add a second row for the same day.
 */
import { useEffect, useState } from 'react';
import { ask, formats, day as dayWords, Ruler, Say, Sheet, Button, TextField, toast } from '@/components/kit';
import { feel } from '@/components/kit/base/feel';
import { metricOf } from '@/lib/health';
import { addDays, isDayKey, localDay } from '@/lib/local-day';
import { flushOutbox } from '@/lib/offline';
import { queueBodyWeight } from '@/lib/offline/body-weight';
import { usePrefs } from '@/lib/prefs';
import { useEntries } from './health-data';

const goodDay = (v: string) => (isDayKey(v) && v >= '2000-01-01' && v <= localDay() ? null : 'Pick a day from 2000 up to today.');

export function LogWeight({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: () => void }) {
  const { entries } = useEntries(metricOf('bodyweight'));
  const { prefs } = usePrefs();
  const [units, setUnits] = useState<'metric' | 'imperial'>(prefs.units);
  /** Null until the ruler is moved. */
  const [kg, setKg] = useState<number | null>(null);
  const [date, setDate] = useState(() => localDay());
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUnits(prefs.units);
    setKg(null);
    setDate(localDay());
    setTouched(false);
  }, [open, prefs.units]);

  const f = formats(units);
  const imperial = units === 'imperial';
  const newest = entries?.[entries.length - 1];
  const start = kg ?? newest?.value ?? 70;

  const save = async () => {
    if (goodDay(date)) return;
    const today = localDay();
    const value = Math.round(start * 100) / 100;
    const recent = entries?.filter((e) => e.date >= addDays(today, -60)).pop();
    if (recent && Math.abs(value - recent.value) > recent.value * 0.1) {
      const answer = await ask({
        title: `${f.weight(recent.value, { bare: true })} to ${f.weight(value)}?`,
        body: 'That’s a big jump.',
        yes: 'It’s right',
        no: 'Fix it',
      });
      if (answer !== 'yes') return;
    }
    const later = entries?.filter((e) => e.date > date).pop();
    queueBodyWeight(value, date);
    void flushOutbox();
    feel('commit');
    onClose();
    if (!navigator.onLine) toast('Logged. It sends when you’re online.');
    else if (later) toast(`Saved for ${dayWords(date)}. Your current weight stays ${f.weight(later.value)}.`);
    else toast(`Logged, ${f.weight(value)}.`);
    onSaved?.();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Bodyweight"
      dirty={touched}
      foot={<Button onPress={save} disabled={!!goodDay(date)}>Log it</Button>}
    >
      <div className="flex flex-col gap-4">
        <Say pose="face-wink">Same time, same scale, no drama.</Say>
        <Ruler
          label="Bodyweight"
          unit={f.unit}
          units={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
          onUnit={(u) => setUnits(u === 'lb' ? 'imperial' : 'metric')}
          min={imperial ? 55 : 25}
          max={imperial ? 880 : 400}
          step={imperial ? 0.2 : 0.1}
          value={f.fromKg(start)}
          format={(n) => n.toFixed(1)}
          onChange={(n) => {
            setKg(f.toKg(n));
            setTouched(true);
          }}
        />
        <TextField
          label="Day"
          type="date"
          value={date}
          onChange={(v) => {
            setDate(v);
            setTouched(true);
          }}
          check={goodDay}
        />
      </div>
    </Sheet>
  );
}
