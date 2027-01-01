'use client';
/**
 * The Train tab: a workout is ready when it opens, fits the time, level and gym,
 * and can be changed row by row before it starts. Everything here is a proposal
 * kept on the phone (lib/workout/draft.ts); nothing is sent until Start.
 *
 * The address is read once and then cleaned: `?routine=<id>`, `start=1`,
 * `lift=<id>`, `focus=<muscle>`, `sheet=filters`.
 */
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Bone, Button, Card, Chip, ErrorState, IconButton, ListRow, Screen, SectionHead, day, toast, useFormat, useGo,
} from '@/components/kit';
import { Icon } from '@/components/kit/base/icon';
import { useMedia } from '@/components/kit/shell/hooks';
import { BodyMap } from '@/components/kit/body-map';
import Chooser from '@/components/workout/builder/chooser';
import Filters, { LEVELS, lengthLabel } from '@/components/workout/builder/filters';
import RestChoice from '@/components/workout/builder/rest-choice';
import Tracker from '@/components/workout/builder/tracker';
import LiftHowTo from '@/components/workout/lifts/lift-howto';
import LiftPicker from '@/components/workout/lifts/lift-picker';
import LiftSwap from '@/components/workout/lifts/lift-swap';
import { useStartWorkout } from '@/components/workout/use-start-workout';
import { useAuth } from '@/lib/auth-context';
import { localDay } from '@/lib/history-stats';
import { MUSCLE_BY_ID, muscleLabel, type MuscleId } from '@/lib/muscles';
import { uid } from '@/lib/offline/core';
import { routineMinutes, targetMuscles, topSet, type Split } from '@/lib/workout/build-plan';
import { filtersAgain, firstShape, mayReplace, readDraft, useBuilder, type BuilderDraft } from '@/lib/workout/draft';
import { allLifts, useLifts, type Lift } from '@/lib/workout/lifts';
import { addCard, moveCard, putCardBack, removeCard, setRest, swapCard } from '@/lib/workout/plan';
import type { PlanCard } from '@/lib/workout/types';
import { routinesApi } from '@/lib/api/routines';

const GYMS: Record<string, string> = { big_gym: 'Big gym', small_gym: 'Small gym', home: 'Home', outdoors: 'Outdoors', travelling: 'Travel' };

/** The split that trains a muscle someone asked for by name. */
function splitFor(muscle: string): Split | null {
  const group = MUSCLE_BY_ID[muscle as MuscleId]?.group;
  if (!group) return null;
  if (group === 'legs') return 'legs';
  if (group === 'back' || muscle === 'biceps' || muscle === 'forearms' || muscle === 'rear_delt') return 'pull';
  return group === 'core' ? 'full' : 'push';
}

/** A card as a catalog lift, for the swap sheet: own and unknown lifts are not in the catalog. */
const liftOf = (card: PlanCard, known: Record<string, Lift>): Lift => known[card.exerciseId] ?? {
  id: card.exerciseId, name: card.name, primary: card.primaryMuscle ? [card.primaryMuscle] : [], secondary: [],
  equipment: card.equipment, level: '', mechanic: card.mechanic, category: '', repMin: 8, repMax: 12,
  restSec: card.restSec, image: null,
};

const count = (saved: unknown): number => {
  try {
    const list = typeof saved === 'string' ? JSON.parse(saved) : saved;
    return Array.isArray(list) && list.length ? list.length : 8;
  } catch {
    return 8;
  }
};

export default function TrainPage() {
  return (
    <Suspense fallback={null}>
      <Train />
    </Suspense>
  );
}

function Train() {
  const { user } = useAuth() as { user: { experience?: string; equipment?: unknown; trainingLocation?: string | null } | null };
  const builder = useBuilder(user?.experience);
  const { draft, loading, failed } = builder;
  const plan = draft?.plan ?? null;
  const lifts = useLifts();
  const u = useFormat();
  const go = useGo();
  const start = useStartWorkout();
  const params = useSearchParams();
  const small = useMedia('(max-width: 359px)');

  const [sheet, setSheet] = useState<'chooser' | 'filters' | 'tracker' | null>(null);
  const [adding, setAdding] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [resting, setResting] = useState<string | null>(null);
  const [howTo, setHowTo] = useState<PlanCard | null>(null);

  const startDraft = (d: BuilderDraft | null) => {
    if (!d?.plan?.exercises.length) return;
    return start({ title: d.plan.title, plan: d.plan, routineId: d.from.kind === 'routine' ? d.from.id : undefined });
  };

  const addLift = (lift: Lift, first = false) => {
    const now = readDraft()?.plan;
    // The live workout still tells lifts apart by their id, so one of each for now.
    if (now?.exercises.some((c) => c.exerciseId === lift.id)) return toast('That one is already in the workout.');
    const card = uid();
    builder.edit((p) => {
      const added = addCard(p, lift, card, Date.now());
      return first ? moveCard(added, card, 0, Date.now()) : added;
    });
    if (first) toast(`${lift.name} is in.`);
  };

  /** What the address and the saved draft ask for, once per visit. */
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const routine = Number(params.get('routine')) || null;
    const focus = splitFor(params.get('focus') ?? '');
    const lift = params.get('lift');
    const begin = params.get('start') === '1';
    const wantFilters = params.get('sheet') === 'filters' || filtersAgain.take();
    // Rewritten in place: a router move here would close the question asked just below.
    if (params.toString()) window.history.replaceState(window.history.state, '', '/workout');
    if (wantFilters) setSheet('filters');

    void (async () => {
      let d = builder.restore();
      const fresh = !!d?.plan && (d.madeOn === localDay(new Date()) || d.edited);
      let ok = true;
      if (routine) {
        const same = d?.from.kind === 'routine' && d.from.id === routine && d.edited;
        if (!same && (await mayReplace(d))) ok = await builder.openRoutine(routine);
      } else if (focus) {
        if (await mayReplace(d)) ok = await builder.build({ ...(d?.shape ?? firstShape(user?.experience)), split: focus });
      } else if (!fresh) {
        const next = await routinesApi.routines().then((r) => r.data.nextRoutineId as number | null, () => null);
        ok = next ? await builder.openRoutine(next) : await builder.build();
      }
      d = readDraft();
      if (lift && d?.plan && !d.plan.exercises.some((c) => c.exerciseId === lift)) {
        const found = (await allLifts())[lift];
        if (found) addLift(found, true);
      }
      if (begin && ok) await startDraft(readDraft());
    })();
    // Once: the address is cleaned above, and a rerun would rebuild under an edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (failed && readDraft()?.plan) toast('Couldn’t build a new one. Here’s the last one.', { bad: true });
  }, [failed]);

  const title = plan?.title || 'Train';
  const cards = plan?.exercises ?? [];
  const shape = draft?.shape ?? firstShape(user?.experience);
  const kit = count(user?.equipment);
  const fromRoutine = draft?.from.kind === 'routine';
  const chips = fromRoutine
    ? [`${routineMinutes(cards.map((c) => ({ exerciseId: c.exerciseId, name: c.name, restSec: c.restSec, sets: c.sets.map((s) => ({ weightKg: s.weightKg, reps: s.targetReps })) })))} min`,
      cards.length === 1 ? '1 lift' : `${cards.length} lifts`]
    : [lengthLabel(shape.durationMin), LEVELS.find((l) => l.value === shape.difficulty)!.label,
      GYMS[user?.trainingLocation ?? ''] ?? (kit === 1 ? '1 kind of kit' : `${kit} kinds of kit`)];
  const muscles = plan ? targetMuscles(plan).slice(0, 3) : [];
  const swapCardNow = cards.find((c) => c.uid === swapping);
  const restCard = cards.find((c) => c.uid === resting);
  const building = loading && !plan;
  const old = draft?.edited && draft.madeOn !== localDay(new Date()) && cards.length > 0;

  const remove = (card: PlanCard) => {
    const at = cards.findIndex((c) => c.uid === card.uid);
    builder.edit((p) => removeCard(p, card.uid, [], Date.now()));
    toast(`${card.name} is out.`, { undo: () => builder.edit((p) => putCardBack(p, card, at, Date.now())) });
  };

  return (
    <Screen
      title="Train"
      gap="loose"
      foot={plan ? <Button onPress={() => startDraft(readDraft())} disabled={!cards.length} why="Add a lift first.">Start workout</Button> : undefined}
    >
      {/* The gear drops a line at large text, rather than squeeze the title into pieces. */}
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setSheet('chooser')} aria-haspopup="dialog" className="flex min-h-11 min-w-0 flex-[1_1_12rem] items-center gap-2 rounded-small text-left">
          <span className="t-d2 min-w-0 [overflow-wrap:anywhere]">{title}</span>
          <span className="flex shrink-0"><Icon name="down" size={20} /></span>
        </button>
        <IconButton icon="filter" label="Tracker settings" onPress={() => setSheet('tracker')} />
      </div>

      {building && (
        <>
          <div className="grid grid-cols-3 gap-3"><Bone h={180} /><Bone h={180} /><Bone h={180} /></div>
          <div className="flex flex-col gap-3">{[0, 1, 2, 3, 4].map((n) => <Bone key={n} h={52} />)}</div>
        </>
      )}

      {!building && !plan && (
        <>
          <ErrorState what="your workout" onRetry={() => void builder.build()} />
          <Button kind="line" onPress={builder.startOver}>Start an empty workout</Button>
        </>
      )}

      {plan && (
        <>
          <div className="flex flex-wrap gap-2">
            {chips.map((c, i) => <Chip key={c} on={i === 0} onPress={() => setSheet('filters')}>{c}</Chip>)}
          </div>

          {old && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="t-s text-mute">From {day(draft!.madeOn)}.</span>
              <Button kind="line" size="small" busy={loading} onPress={() => void builder.build()}>Start fresh</Button>
            </div>
          )}

          {muscles.length > 0 && (
            <section className="flex flex-col gap-3">
              <SectionHead title="Target muscles" />
              <div className="grid grid-cols-3 gap-3">
                {muscles.map(({ id, share }) => {
                  const muscle = MUSCLE_BY_ID[id as MuscleId];
                  if (!muscle) return null;
                  return (
                    <div key={id} className="flex min-w-0 flex-col items-center gap-1.5 rounded-card border-2 border-line bg-surface px-1.5 py-3 text-center">
                      <BodyMap side={muscle.view === 'back' ? 'back' : 'front'} height={small ? 96 : 116} fills={{ [id]: 'main' }} label={`${muscleLabel(id as MuscleId)}, ${share}% of your sets`} />
                      <span className="t-s w-full font-bold [overflow-wrap:anywhere]">{muscle.label}</span>
                      <span className="t-d3">{share}%</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <SectionHead title={cards.length === 1 ? '1 exercise' : `${cards.length} exercises`} action={{ label: 'Add', onPress: () => setAdding(true) }} />
            {cards.length > 0 ? (
              <Card>
                {cards.map((card) => {
                  const top = topSet(card);
                  const sets = top.sets === 1 ? '1 set' : `${top.sets} sets`;
                  return (
                    <ListRow
                      key={card.uid}
                      lead="dumbbell"
                      title={card.name}
                      sub={top.weightKg ? `${sets}, ${u.set(top.weightKg, top.reps)}` : `${sets} of ${top.reps}`}
                      onPress={() => { if (card.exerciseId) setHowTo(card); else setSwapping(card.uid); }}
                      end={<IconButton plain icon="more" label={`Options for ${card.name}`} onPress={() => setSwapping(card.uid)} />}
                    />
                  );
                })}
              </Card>
            ) : (
              <>
                <p className="text-mute">
                  {draft?.from.kind === 'made' && !draft.edited ? 'Nothing fits that with your equipment.' : 'Nothing in here yet.'}
                </p>
                <Button kind="line" onPress={() => setAdding(true)}>Add an exercise</Button>
              </>
            )}
          </section>
        </>
      )}

      <Chooser
        open={sheet === 'chooser'}
        onClose={() => setSheet(null)}
        onPickForMe={async () => { if (await mayReplace(readDraft())) await builder.build({ ...shape, split: 'auto' }); }}
        onRoutine={async (id) => { if (await mayReplace(readDraft())) await builder.openRoutine(id); }}
        onEmpty={() => void start({ title: 'Workout', plan: { title: 'Workout', editedAt: 0, exercises: [] } })}
      />
      <Filters
        open={sheet === 'filters'}
        onClose={() => setSheet(null)}
        shape={shape}
        equipment={`${kit} of 8 picked`}
        onShape={builder.setShape}
        onEquipment={() => { filtersAgain.set(); go('/workout/equipment'); }}
        onRebuild={async () => { if (await mayReplace(readDraft())) await builder.build(readDraft()?.shape); }}
      />
      <Tracker open={sheet === 'tracker'} onClose={() => setSheet(null)} />
      <LiftPicker open={adding} onClose={() => setAdding(false)} title="Add exercise" onPick={(l) => addLift(l)} />
      {swapCardNow && (
        <LiftSwap
          open
          onClose={() => setSwapping(null)}
          lift={liftOf(swapCardNow, lifts.byId)}
          restSec={swapCardNow.restSec}
          onPick={(l) => {
            if (cards.some((c) => c.exerciseId === l.id)) return toast('That one is already in the workout.');
            builder.edit((p) => swapCard(p, swapCardNow.uid, l, uid(), [], Date.now()));
          }}
          onRest={() => setResting(swapCardNow.uid)}
          onRemove={() => remove(swapCardNow)}
        />
      )}
      <RestChoice
        open={!!restCard}
        onClose={() => setResting(null)}
        value={restCard?.restSec ?? 0}
        onPick={(sec) => builder.edit((p) => setRest(p, resting!, sec, Date.now()))}
      />
      <LiftHowTo open={!!howTo} onClose={() => setHowTo(null)} liftId={howTo?.exerciseId ?? ''} name={howTo?.name ?? ''} />
    </Screen>
  );
}
