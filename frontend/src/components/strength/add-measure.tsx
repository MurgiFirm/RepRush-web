'use client';
/**
 * A tape measurement or body fat. Needs a connection, and keeps the number on
 * the sheet when saving fails.
 */
import { useEffect, useState } from 'react';
import { Button, ChipRow, formats, Ruler, Sheet, TextField, toast } from '@/components/kit';
import { profileApi } from '@/lib/api';
import { sayNo } from '@/lib/api/people';
import { METRICS, metricOf, type MetricId } from '@/lib/health';
import { isDayKey, localDay } from '@/lib/local-day';
import { usePrefs } from '@/lib/prefs';
import { cmToIn, inToCm } from '@/lib/units';
import { useEntries } from './health-data';

const goodDay = (v: string) => (isDayKey(v) && v >= '2000-01-01' && v <= localDay() ? null : 'Pick a day from 2000 up to today.');
const CHIPS = METRICS.filter((m) => m.id !== 'bodyweight').map((m) => ({ value: m.id, label: m.name }));

export function AddMeasure({
  open, onClose, metric, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  metric?: MetricId;
  onSaved?: (metric: MetricId) => void;
}) {
  const { prefs } = usePrefs();
  const [chip, setChip] = useState<MetricId>('waist');
  const [side, setSide] = useState<'right' | 'left'>('right');
  const [units, setUnits] = useState<'metric' | 'imperial'>(prefs.units);
  /** Stored units (cm or %); null until the ruler is moved. */
  const [value, setValue] = useState<number | null>(null);
  const [date, setDate] = useState(() => localDay());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setChip(metric && metric !== 'bodyweight' ? metric : 'waist');
    setSide('right');
    setUnits(prefs.units);
    setValue(null);
    setDate(localDay());
  }, [open, metric, prefs.units]);

  const m = metricOf(chip);
  const { entries } = useEntries(m);
  const key = m.keys[side === 'left' ? m.keys.length - 1 : 0];
  const f = formats(units);
  const percent = m.kind === 'percent';
  const inches = !percent && units === 'imperial';
  const start = value ?? entries?.filter((e) => e.key === key).pop()?.value ?? m.start;
  const shown = inches ? cmToIn(start) : start;

  const save = async () => {
    if (goodDay(date)) return;
    setBusy(true);
    try {
      const stored = Math.round(start * 10) / 10;
      await profileApi.logHealth(key, stored, date);
      onClose();
      const name = m.keys.length > 1 ? `${m.name}, ${side}` : m.name;
      toast(`${name}, ${percent ? `${stored}%` : f.length(stored)}. Saved.`);
      onSaved?.(m.id);
    } catch (e) {
      toast(sayNo(e, 'Couldn’t save. Try again.'), { bad: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add entry"
      dirty={value !== null}
      foot={<Button onPress={save} busy={busy} disabled={!!goodDay(date)}>Save</Button>}
    >
      <div className="flex flex-col gap-4">
        <ChipRow
          label="Measurement"
          items={CHIPS}
          value={chip}
          wrap
          onChange={(next) => {
            setChip(next as MetricId);
            setValue(null);
          }}
        />
        {m.keys.length > 1 && (
          <ChipRow
            label="Side"
            items={[{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }]}
            value={side}
            onChange={(next) => {
              setSide(next as 'right' | 'left');
              setValue(null);
            }}
          />
        )}
        <Ruler
          // A new ruler for each scale, so one never inherits the other's position.
          key={percent ? 'percent' : units}
          label={m.name}
          unit={percent ? '%' : f.lengthUnit}
          units={percent ? undefined : [{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }]}
          onUnit={(u) => setUnits(u === 'in' ? 'imperial' : 'metric')}
          min={percent ? 3 : inches ? 4 : 10}
          max={percent ? 60 : inches ? 98.5 : 250}
          step={percent ? 0.5 : inches ? 0.25 : 0.5}
          value={Math.round(shown * 100) / 100}
          onChange={(n) => setValue(inches ? inToCm(n) : n)}
        />
        <TextField label="Day" type="date" value={date} onChange={setDate} check={goodDay} />
        <p className="t-s text-center text-mute">Only you can see your measurements.</p>
      </div>
    </Sheet>
  );
}
