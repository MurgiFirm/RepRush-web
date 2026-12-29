'use client';
/** The kit a generated workout may use. Saved on the account, not on this phone. */
import { useEffect, useState } from 'react';
import { BackBar, Button, Card, ChipRow, Screen, SwitchRow, useBack, useUnsavedGuard } from '@/components/kit';
import { toast } from '@/components/kit/shell/toast';
import { profileApi } from '@/lib/api/profile';
import { useAuth } from '@/lib/auth-context';
import { EQUIPMENT_LABEL } from '@/lib/workout/match';

const ORDER = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell', 'band', 'plate'];
const NAMES: Record<string, string> = { dumbbell: 'Dumbbells', cable: 'Cables', machine: 'Machines', band: 'Bands', plate: 'Plates', kettlebell: 'Kettlebells' };
const PLACES = [
  { value: 'big_gym', label: 'Big gym', kit: ORDER },
  { value: 'small_gym', label: 'Small gym', kit: ['dumbbell', 'cable', 'machine', 'bodyweight', 'barbell'] },
  { value: 'home', label: 'Home', kit: ['dumbbell', 'band', 'bodyweight'] },
  { value: 'travelling', label: 'Travel', kit: ['bodyweight', 'band'] },
];

/** The account keeps the list as JSON text; none saved means the server assumes all of it. */
function saved(value: unknown): string[] {
  try {
    const list = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(list) && list.length) return ORDER.filter((k) => list.includes(k));
  } catch { /* unreadable: the same as none */ }
  return ORDER;
}

export default function EquipmentPage() {
  const { user, refresh } = useAuth() as { user: { equipment?: unknown; trainingLocation?: string | null } | null; refresh: () => Promise<unknown> };
  const [kit, setKit] = useState<string[] | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const back = useBack('/workout');

  const before = saved(user?.equipment);
  const picked = kit ?? before;
  const where = place ?? user?.trainingLocation ?? null;
  const dirty = !done && ((kit !== null && kit.join() !== before.join()) || (place !== null && place !== user?.trainingLocation));
  useUnsavedGuard(dirty);
  // Leave only after the guard has seen that nothing is unsaved.
  useEffect(() => { if (done) back(); }, [done, back]);

  const save = async () => {
    try {
      await profileApi.update({ equipment: picked, ...(where ? { trainingLocation: where } : {}) });
      await refresh();
      setDone(true);
    } catch {
      toast('Couldn’t save that. Try again.', { bad: true });
    }
  };

  return (
    <Screen
      title="Equipment"
      top={<BackBar title="Equipment" parent="/workout" />}
      foot={<Button onPress={save} disabled={!picked.length} why="Pick at least one. Bodyweight counts.">Save</Button>}
    >
      <ChipRow
        label="Where you train"
        wrap
        items={PLACES.map(({ value, label }) => ({ value, label }))}
        value={where}
        onChange={(v) => { setPlace(v); setKit([...ORDER].filter((k) => PLACES.find((p) => p.value === v)!.kit.includes(k))); }}
      />
      <Card>
        {ORDER.map((id) => (
          <SwitchRow
            key={id}
            lead="dumbbell"
            title={NAMES[id] ?? EQUIPMENT_LABEL[id]}
            on={picked.includes(id)}
            onChange={(on) => setKit(ORDER.filter((k) => (k === id ? on : picked.includes(k))))}
          />
        ))}
      </Card>
    </Screen>
  );
}
