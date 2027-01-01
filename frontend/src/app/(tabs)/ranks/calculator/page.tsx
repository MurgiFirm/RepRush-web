'use client';
/**
 * The rank calculator: a lift, a weight, the reps, and what rank that is.
 *
 * Why the numbers live outside the component: the phone's Back from the result
 * must find them as they were.
 */
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Button, Card, IconButton, RepLifting, Screen, BackBar, Stepper, SwitchRow, ask, toast, useFormat, useGo, useOnline,
} from '@/components/kit';
import { useMedia } from '@/components/kit/shell/hooks';
import { addCheck } from '@/components/strength/calc-store';
import NeedsCard from '@/components/strength/needs-card';
import { useRanks } from '@/components/strength/ranks/use-ranks';
import LiftPicker from '@/components/workout/lifts/lift-picker';
import { ranksApi, type Need } from '@/lib/api/ranks';
import { useAuth } from '@/lib/auth-context';
import { GROUP_LABEL, MUSCLE_BY_ID, type MuscleId } from '@/lib/muscles';
import { statsChanged } from '@/lib/shell-stats';
import { EQUIPMENT_LABEL, useLifts, type Lift } from '@/lib/workout/lifts';

/** The lifts most people reach for first. */
const FEATURED = [
  'Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Squat', 'Barbell_Deadlift', 'Standing_Military_Press',
  'Bent_Over_Barbell_Row', 'Barbell_Curl', 'Wide-Grip_Lat_Pulldown', 'Leg_Press',
];

/** Kept while the app is open. `kg` and `reps` are unset until somebody changes them. */
const kept = { lift: FEATURED[0], kg: null as number | null, reps: null as number | null, save: false, asked: '' };

/** "Barbell, back and legs". */
function about(lift: Lift): string {
  const groups = [...lift.primary, ...lift.secondary]
    .map((m) => MUSCLE_BY_ID[m as MuscleId]?.group)
    .filter(Boolean)
    .map((g) => GROUP_LABEL[g!].toLowerCase());
  return `${EQUIPMENT_LABEL[lift.equipment] ?? lift.equipment}, ${Array.from(new Set(groups)).slice(0, 2).join(' and ')}`;
}

function Calculator() {
  const fmt = useFormat();
  const go = useGo();
  const { user } = useAuth();
  const { online } = useOnline();
  const { byId } = useLifts();
  const ranks = useRanks();
  const short = useMedia('(max-height: 700px)');
  const wanted = useSearchParams().get('lift');
  const [id, setId] = useState(kept.lift);
  const [kg, setKg] = useState(kept.kg);
  const [reps, setReps] = useState(kept.reps);
  const [save, setSave] = useState(kept.save);
  const [picking, setPicking] = useState(false);

  const choose = (next: string) => {
    if (next === kept.lift) return;
    Object.assign(kept, { lift: next, kg: null, reps: null });
    setId(next);
    setKg(null);
    setReps(null);
  };
  // `?lift=` starts there, once: coming Back from the result keeps what was chosen since.
  useEffect(() => {
    if (!wanted || wanted === kept.asked) return;
    kept.asked = wanted;
    choose(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);

  const lift = byId[id];
  const best = ranks.data?.exercises.find((e) => e.exerciseId === id);
  const body = lift?.equipment === 'bodyweight';
  const weight = kg ?? best?.bestWeightKg ?? (body ? 0 : fmt.unit === 'lb' ? fmt.toKg(135) : 60);
  const count = reps ?? best?.bestReps ?? 5;

  const needs: Need[] = user ? [...(user.sex ? [] : (['sex'] as const)), ...(user.weightKg ? [] : (['bodyweight'] as const))] : [];
  const why = !online ? 'Needs a connection.'
    : needs.length ? 'Add your details first.'
      : !lift ? 'Pick a lift.'
        : !body && !(weight > 0) ? 'Put some weight on it.'
          : null;

  const step = (by: 1 | -1) => {
    const at = FEATURED.indexOf(id);
    choose(FEATURED[at < 0 ? 0 : (at + by + FEATURED.length) % FEATURED.length]);
  };

  const rank = async () => {
    if (!lift) return;
    const bestKg = best?.bestWeightKg ?? 0;
    if (weight > 300 || (bestKg > 0 && weight > bestKg * 1.5)) {
      if ((await ask({ title: `${fmt.weight(weight)}, really?`, yes: 'Really', no: 'Fix it' })) !== 'yes') return;
    }
    const age = user?.birthDate
      ? Math.floor((Date.now() - new Date(user.birthDate).getTime()) / (365.25 * 86_400_000))
      : undefined;
    const lifted = { exerciseId: id, weightKg: weight, reps: count };
    try {
      const { data } = await ranksApi.check({ ...lifted, bodyweightKg: user!.weightKg!, sex: user!.sex ?? undefined, age });
      let saved = false;
      if (save) {
        try {
          await ranksApi.record(lifted);
          saved = true;
          statsChanged();
        } catch {
          toast('Couldn’t save it. Try Save it below.', { bad: true });
        }
      }
      addCheck({ ...lifted, at: Date.now(), name: lift.name, rank: data.rank, next: data.next, saved });
      sessionStorage.setItem('reprush_calc_new', '1');
      go('/ranks/calculator/result');
    } catch {
      toast('Couldn’t work that out. Try again.', { bad: true });
    }
  };

  return (
    <Screen
      title="Rank calculator"
      top={<BackBar title="Rank calculator" parent="/ranks" />}
      foot={
        <>
          <Button onPress={rank} disabled={!!why} why={why ?? undefined}>Get my rank</Button>
          <Button kind="line" size="small" href="/ranks/calculator/history">Past checks</Button>
        </>
      }
    >
      <NeedsCard needs={needs} />

      <div className="flex items-center gap-2">
        <IconButton icon="back" label="Previous lift" onPress={() => step(-1)} />
        <button type="button" onClick={() => setPicking(true)} className="flex min-h-11 min-w-0 flex-1 flex-col items-center text-center">
          {/* A long catalogue name would take five lines on a narrow phone. */}
          <span className={`${(lift?.name.length ?? 0) > 18 ? 't-d3' : 't-d2'} max-w-full [overflow-wrap:anywhere]`}>{lift?.name ?? 'Pick a lift'}</span>
          {lift && <span className="t-s text-mute">{about(lift)}</span>}
        </button>
        <IconButton icon="next" label="Next lift" onPress={() => step(1)} />
      </div>

      <div className="flex justify-center">
        <RepLifting height={short ? 150 : 236} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Stepper
          label={body ? 'Added weight' : 'Weight'}
          value={fmt.fromKg(weight)}
          onChange={(v) => setKg((kept.kg = Math.min(500, fmt.toKg(v))))}
          min={0}
          max={fmt.fromKg(500)}
          step={fmt.step}
          unit={fmt.unit}
        />
        <Stepper label="Reps" value={count} onChange={(v) => setReps((kept.reps = v))} min={1} max={30} step={1} />
      </div>
      {count > 12 && <p className="t-s text-center text-mute">Ranks count up to 12 reps.</p>}

      <Card>
        <SwitchRow title="Save this rank" sub="For lifts you did before RepRush" on={save} onChange={(v) => setSave((kept.save = v))} />
      </Card>

      <LiftPicker
        open={picking}
        onClose={() => setPicking(false)}
        title="Pick a lift"
        onPick={(l) => (l.own ? void toast('Home-made lifts can’t be ranked.') : choose(l.id))}
      />
    </Screen>
  );
}

export default function CalculatorPage() {
  return (
    <Suspense>
      <Calculator />
    </Suspense>
  );
}
