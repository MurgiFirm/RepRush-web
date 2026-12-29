'use client';
/** "Shape the session": how long, how hard, which split, and with what. */
import { useState } from 'react';
import { Button, Card, ChipRow, ListRow, Rep, Sheet } from '@/components/kit';
import RestChoice, { restLabel } from '@/components/workout/builder/rest-choice';
import { toast } from '@/components/kit/shell/toast';
import { usePrefs } from '@/lib/prefs';
import type { Shape } from '@/lib/workout/draft';

const LENGTHS = [30, 45, 60, 90] as const;
export const lengthLabel = (min: number) => (min === 60 ? '1 hour' : `${min} min`);
export const LEVELS = [
  { value: 'beginner', label: 'Easy' },
  { value: 'intermediate', label: 'Medium' },
  { value: 'advanced', label: 'Hard' },
] as const;
const SPLITS = [
  { value: 'auto', label: 'Auto' },
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'legs', label: 'Legs' },
  { value: 'full', label: 'Full' },
] as const;

export default function Filters({ open, onClose, shape, equipment, onShape, onEquipment, onRebuild }: {
  open: boolean;
  onClose: () => void;
  shape: Shape;
  /** "5 of 8 picked". */
  equipment: string;
  onShape: (s: Shape) => void;
  onEquipment: () => void;
  onRebuild: () => void;
}) {
  const { prefs, set } = usePrefs();
  const [rest, setRest] = useState(false);
  const head = (text: string) => <h3 className="font-black">{text}</h3>;

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Shape the session" art={<Rep pose="face-smirk" height={170} />}>
        {head('How long?')}
        <ChipRow label="How long?" wrap items={LENGTHS.map((m) => ({ value: m, label: lengthLabel(m) }))} value={shape.durationMin} onChange={(durationMin) => onShape({ ...shape, durationMin })} />
        {head('How hard?')}
        <ChipRow label="How hard?" wrap items={[...LEVELS]} value={shape.difficulty} onChange={(difficulty) => onShape({ ...shape, difficulty })} />
        {head('Split')}
        <ChipRow label="Split" wrap items={[...SPLITS]} value={shape.split} onChange={(split) => onShape({ ...shape, split })} />
        <Card divided>
          <ListRow lead="dumbbell" title="Equipment" sub={equipment} onPress={onEquipment} />
          <ListRow lead="timer" title="Rest between sets" sub={restLabel(prefs.defaultRest)} onPress={() => setRest(true)} />
        </Card>
        <Button onPress={() => { onClose(); onRebuild(); }}>Rebuild my workout</Button>
      </Sheet>
      <RestChoice
        open={open && rest}
        onClose={() => setRest(false)}
        value={prefs.defaultRest}
        onPick={(sec) => void set('defaultRest', sec).catch((e: Error) => toast(e.message, { bad: true }))}
      />
    </>
  );
}
