'use client';
/** "Tracker settings", opened from the builder and, later, from the live workout. */
import { useEffect, useState } from 'react';
import { Card, ChipRow, ListRow, Sheet, SwitchRow } from '@/components/kit';
import RestChoice, { restLabel } from '@/components/workout/builder/rest-choice';
import { toast } from '@/components/kit/shell/toast';
import { adoptTrackerSettings, usePrefs, type Prefs } from '@/lib/prefs';

export default function Tracker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { prefs, set } = usePrefs();
  const [rest, setRest] = useState(false);
  useEffect(() => adoptTrackerSettings(), []);
  const save = <K extends keyof Prefs>(name: K, value: Prefs[K]) =>
    void set(name, value).catch((e: Error) => toast(e.message, { bad: true }));

  const pair = <V extends string>(label: string, values: readonly V[], value: V, onChange: (v: V) => void) => (
    <div className="flex min-h-[3.25rem] flex-wrap items-center justify-between gap-3">
      <span className="font-bold">{label}</span>
      <ChipRow label={label} wrap items={values.map((v) => ({ value: v, label: v }))} value={value} onChange={onChange} />
    </div>
  );
  const flag = (name: 'autoRest' | 'nextAdvancesSet' | 'showRankStrip' | 'copyLastNumbers', title: string, sub?: string) => (
    <SwitchRow title={title} sub={sub} on={prefs[name]} onChange={(on) => save(name, on)} />
  );

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Tracker settings" tall>
        <Card>
          {pair('Weight', ['kg', 'lb'] as const, prefs.units === 'imperial' ? 'lb' : 'kg', (v) => save('units', v === 'lb' ? 'imperial' : 'metric'))}
          {pair('Distance', ['km', 'mi'] as const, prefs.distance, (v) => save('distance', v))}
        </Card>
        <Card>
          {flag('autoRest', 'Start rest timer by itself', 'When you tick a set')}
          <ListRow title="Default rest" sub={restLabel(prefs.defaultRest)} onPress={() => setRest(true)} />
          {flag('nextAdvancesSet', 'Next jumps to next set')}
          {flag('showRankStrip', 'Show rank to beat')}
          {flag('copyLastNumbers', 'Copy last routine’s numbers')}
        </Card>
        <h3 className="font-black">Effort scale</h3>
        <ChipRow
          label="Effort scale"
          wrap
          items={[{ value: 'rir', label: 'Reps in reserve' }, { value: 'rpe', label: 'RPE' }, { value: 'off', label: 'Off' }]}
          value={prefs.effort}
          onChange={(v) => save('effort', v as Prefs['effort'])}
        />
        {prefs.effort !== 'off' && (
          <p className="t-s text-mute">{prefs.effort === 'rir' ? 'How many more you could have done.' : 'How hard it was, 1 to 10.'}</p>
        )}
      </Sheet>
      <RestChoice open={open && rest} onClose={() => setRest(false)} value={prefs.defaultRest} onPick={(sec) => save('defaultRest', sec)} />
    </>
  );
}
