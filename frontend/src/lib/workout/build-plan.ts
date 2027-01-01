/**
 * The arithmetic of the workout builder: splits, which muscles a plan hits, what
 * a lift's row says, and putting back what the server leaves out of a routine.
 *
 * Pure, with type-only imports, so Node runs it (tools/checks/builder.mjs).
 */
import type { LivePlan, PlanCard } from './types';

export type Split = 'auto' | 'push' | 'pull' | 'legs' | 'full';

/** Muscle ids each split asks the server for. `auto` asks for none. */
const SPLIT_MUSCLES: Record<Exclude<Split, 'auto'>, string[]> = {
  push: ['upper_chest', 'mid_chest', 'lower_chest', 'front_delt', 'side_delt', 'triceps'],
  pull: ['traps', 'lats', 'upper_back', 'lower_back', 'rear_delt', 'biceps', 'forearms'],
  legs: ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'],
  full: ['quads', 'hamstrings', 'glutes', 'mid_chest', 'lats', 'side_delt', 'abs'],
};
const SPLIT_TITLE: Record<Exclude<Split, 'auto'>, string> = {
  push: 'Push day', pull: 'Pull day', legs: 'Leg day', full: 'Full body',
};

export const musclesFor = (split: Split) => (split === 'auto' ? undefined : SPLIT_MUSCLES[split].join(','));
export const titleFor = (split: Split, fromServer: string) => (split === 'auto' ? fromServer : SPLIT_TITLE[split]);

/**
 * Working sets per first muscle, biggest first, in whole per cent that add up to
 * 100 (the leftover points go to the largest remainders).
 */
export function targetMuscles(plan: LivePlan): { id: string; share: number }[] {
  const sets = new Map<string, number>();
  for (const c of plan.exercises) {
    const n = c.sets.filter((s) => !s.isWarmup).length;
    if (c.primaryMuscle && n) sets.set(c.primaryMuscle, (sets.get(c.primaryMuscle) ?? 0) + n);
  }
  const total = Array.from(sets.values()).reduce((a, b) => a + b, 0);
  if (!total) return [];
  const all = Array.from(sets, ([id, n]) => ({ id, n, share: Math.floor((n * 100) / total), rest: (n * 100) % total }));
  let spare = 100 - all.reduce((a, m) => a + m.share, 0);
  [...all].sort((a, b) => b.rest - a.rest).forEach((m) => { if (spare-- > 0) m.share++; });
  return all.sort((a, b) => b.n - a.n).map(({ id, share }) => ({ id, share }));
}

/** The heaviest working set, and how many working sets there are. */
export function topSet(card: PlanCard): { sets: number; weightKg: number | null; reps: number } {
  const work = card.sets.filter((s) => !s.isWarmup);
  const rows = work.length ? work : card.sets;
  const top = rows.reduce((best, r) => ((r.weightKg ?? 0) > (best?.weightKg ?? 0) ? r : best), rows[0]);
  return { sets: rows.length, weightKg: top?.weightKg || null, reps: top?.targetReps ?? 0 };
}

/** Only for a rest the person chose themselves; else each lift keeps its own. */
export const applyRest = (plan: LivePlan, sec: number): LivePlan =>
  ({ ...plan, exercises: plan.exercises.map((c) => ({ ...c, restSec: sec })) });

export interface RoutineLift {
  exerciseId: string;
  name: string;
  restSec: number;
  sets: { weightKg: number | null; reps: number | null }[];
}
/** What is known about a lift by id, for the ones the server skipped. */
export interface KnownLift { primary: string[]; equipment: string; mechanic: 'compound' | 'isolation' | null; repMin: number; repMax: number }

/**
 * The server's plan for a routine leaves out own lifts and lifts that left the
 * catalog (edge case 21). Put each back in its place, as the routine wrote it.
 */
export function withMissing(plan: LivePlan, routine: RoutineLift[], known: Record<string, KnownLift>): LivePlan {
  const left = [...plan.exercises];
  const cards = routine.map((r, i): PlanCard => {
    const at = left.findIndex((c) => c.exerciseId === r.exerciseId);
    if (at >= 0) return left.splice(at, 1)[0];
    const lift = known[r.exerciseId];
    const middle = lift ? Math.round((lift.repMin + lift.repMax) / 2) : 8;
    return {
      uid: `m${i}`,
      exerciseId: r.exerciseId,
      name: r.name,
      primaryMuscle: lift?.primary[0] ?? '',
      equipment: lift?.equipment ?? '',
      mechanic: lift?.mechanic ?? null,
      restSec: r.restSec,
      sets: (r.sets.length ? r.sets : [{ weightKg: null, reps: null }]).map((s, j) => ({
        uid: `m${i}r${j}`, setNumber: j + 1, isWarmup: false, targetReps: s.reps ?? middle, weightKg: s.weightKg,
      })),
      fromHistory: false,
    };
  });
  return { ...plan, exercises: [...cards, ...left] };
}

export interface LoggedSet { exerciseId?: string; exerciseName: string; setNumber: number; actualReps: number; weightKg: number; isWarmup?: boolean }

/** "Copy last routine's numbers": what was lifted last time, row for row; a row with no partner keeps its own. */
export function withLastNumbers(plan: LivePlan, logged: LoggedSet[]): LivePlan {
  const sorted = [...logged].filter((s) => !s.isWarmup).sort((a, b) => a.setNumber - b.setNumber);
  return {
    ...plan,
    exercises: plan.exercises.map((card) => {
      const mine = sorted.filter((s) =>
        (s.exerciseId && card.exerciseId ? s.exerciseId === card.exerciseId : s.exerciseName === card.name));
      let n = 0;
      return {
        ...card,
        sets: card.sets.map((row) => {
          const then = row.isWarmup ? undefined : mine[n++];
          return then ? { ...row, weightKg: then.weightKg || null, targetReps: then.actualReps } : row;
        }),
      };
    }),
  };
}

/** How long a routine takes: 40 s a set plus its rest, to the nearest 5 minutes. */
export function routineMinutes(lifts: RoutineLift[]): number {
  const sec = lifts.reduce((t, l) => t + Math.max(1, l.sets.length) * (40 + l.restSec), 0);
  return Math.max(5, Math.round(sec / 300) * 5);
}

// ── self-check ──────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (v: unknown, m: string) => { if (!v) throw new Error(`build-plan: ${m}`); };
  const row = (targetReps: number, weightKg: number | null, isWarmup = false) =>
    ({ uid: `${Math.random()}`, setNumber: 1, isWarmup, targetReps, weightKg });
  const card = (exerciseId: string, primaryMuscle: string, sets: ReturnType<typeof row>[]): PlanCard => ({
    uid: exerciseId, exerciseId, name: exerciseId, primaryMuscle, equipment: 'barbell', mechanic: null, restSec: 90,
    sets, fromHistory: false,
  });
  const plan: LivePlan = {
    title: 'x', editedAt: 0,
    exercises: [card('a', 'quads', [row(5, 60, true), row(3, 100), row(5, 110), row(5, 105)]), card('b', 'glutes', [row(8, null)]), card('c', 'calves', [row(8, null)])],
  };
  const shares = targetMuscles(plan);
  ok(shares.reduce((t, m) => t + m.share, 0) === 100 && shares[0].id === 'quads' && shares[0].share === 60, 'shares add to 100');
  ok(targetMuscles({ ...plan, exercises: [] }).length === 0, 'no lifts, no muscles');
  const top = topSet(plan.exercises[0]);
  ok(top.sets === 3 && top.weightKg === 110 && top.reps === 5, 'the heaviest working set, warm-ups not counted');
  ok(topSet(plan.exercises[1]).weightKg === null, 'no weight stays none');
  const routine: RoutineLift[] = [
    { exerciseId: 'custom:1', name: 'Mine', restSec: 0, sets: [{ weightKg: 5, reps: null }] },
    { exerciseId: 'a', name: 'a', restSec: 90, sets: [] },
  ];
  const full = withMissing({ ...plan, exercises: [plan.exercises[0]] }, routine, {});
  ok(full.exercises.map((c) => c.exerciseId).join() === 'custom:1,a', 'a lost lift goes back in its place');
  ok(full.exercises[0].sets[0].weightKg === 5 && full.exercises[0].sets[0].targetReps === 8, 'with the routine\'s numbers');
  const last = withLastNumbers(plan, [{ exerciseId: 'a', exerciseName: 'a', setNumber: 1, actualReps: 4, weightKg: 120 }]);
  ok(last.exercises[0].sets[0].weightKg === 60 && last.exercises[0].sets[1].weightKg === 120 && last.exercises[0].sets[2].weightKg === 110, 'last numbers, row for row');
  ok(routineMinutes([{ exerciseId: 'a', name: 'a', restSec: 120, sets: Array(15).fill({ weightKg: null, reps: 5 }) }]) === 40, 'minutes to the nearest 5');
  ok(musclesFor('auto') === undefined && musclesFor('legs')!.includes('quads') && titleFor('legs', 'Legs') === 'Leg day', 'splits');
  return 'build-plan ok';
};
