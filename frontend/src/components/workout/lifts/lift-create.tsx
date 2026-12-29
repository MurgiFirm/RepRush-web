'use client';
/**
 * Making a lift that is not in the catalogue.
 *
 * Load-bearing: a name that already exists is refused here, ignoring case,
 * spaces and hyphens. Two "Push-Up"s would split one lift's history in two.
 */
import { useEffect, useState } from 'react';
import { Button, ChipRow, Say, Sheet, TextField, toast, useOnline } from '@/components/kit';
import { errorWords } from '@/lib/api/errors';
import { routinesApi } from '@/lib/api/routines';
import { GROUP_LABEL, musclesInGroup, type MuscleGroup } from '@/lib/muscles';
import { EQUIPMENT_LABEL, useLifts, type Lift } from '@/lib/workout/lifts';
import { plain } from '@/lib/workout/match';

const GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
const same = (name: string) => plain(name).replace(/\s+/g, '');

export default function LiftCreate({
  open, onClose, name: typed = '', onMade,
}: {
  open: boolean;
  onClose: () => void;
  name?: string;
  onMade: (lift: Lift) => void;
}) {
  const { list, reload } = useLifts();
  const { online } = useOnline();
  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [muscle, setMuscle] = useState<string>(musclesInGroup('chest')[0].id);
  const [equipment, setEquipment] = useState('barbell');

  useEffect(() => {
    if (!open) return;
    setName(typed.slice(0, 60));
    setGroup('chest');
    setMuscle(musclesInGroup('chest')[0].id);
    setEquipment('barbell');
  }, [open, typed]);

  const clash = name.trim() ? list?.find((l) => same(l.name) === same(name)) : undefined;
  const take = (lift: Lift) => {
    onClose();
    onMade(lift);
  };

  const create = async () => {
    try {
      const res = await routinesApi.createExercise({ name: name.trim(), primaryMuscle: muscle, equipment, mechanic: 'compound' });
      await reload();
      take({ ...(res.data as Lift), own: true });
    } catch (e) {
      toast(online ? errorWords(e, 'Couldn’t create it.') : 'Couldn’t create it. You need a connection for this one.', { bad: true });
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Create an exercise"
      dirty={!!name.trim() && name !== typed}
      foot={<Button onPress={create} disabled={!name.trim() || !!clash}>Create it</Button>}
    >
      <TextField label="Name" value={name} onChange={setName} max={60} error={clash ? 'You already have that one.' : undefined} />
      {clash && <Button kind="line" size="small" onPress={() => take(clash)}>Use it</Button>}
      <p className="font-black">Main muscle</p>
      <ChipRow
        wrap
        label="Muscle group"
        value={group}
        items={GROUPS.map((g) => ({ value: g, label: GROUP_LABEL[g] }))}
        onChange={(v) => {
          setGroup(v as MuscleGroup);
          setMuscle(musclesInGroup(v as MuscleGroup)[0].id);
        }}
      />
      <ChipRow
        wrap
        label="Muscle"
        value={muscle}
        items={musclesInGroup(group).map((m) => ({ value: m.id as string, label: m.label }))}
        onChange={(v) => setMuscle(v as string)}
      />
      <p className="font-black">Equipment</p>
      <ChipRow
        wrap
        label="Equipment"
        value={equipment}
        items={Object.entries(EQUIPMENT_LABEL).map(([value, label]) => ({ value, label }))}
        onChange={(v) => setEquipment(v as string)}
      />
      <Say pose="face-wink">Home-made lifts count for XP, but they can’t be ranked.</Say>
    </Sheet>
  );
}
