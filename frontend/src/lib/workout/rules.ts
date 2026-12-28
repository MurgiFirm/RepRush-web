/**
 * What a tick saves, what may be ticked, how a set reads, and when a workout is
 * finished or forgotten. Pure; kg is what is stored, lb only exists at the edges.
 */
import type { Draft, PlanCard, PlanRow, DoneSet } from './types';

type Unit = 'kg' | 'lb';

// Same number as `lib/units.ts`, which cannot be imported here (it pulls in React).
const KG_PER_LB = 0.45359237;
const MAX_REPS = 500;
const MAX_KG = 1000;
const STILL_GOING_MS = 3 * 60 * 60 * 1000;

/** Bodyweight lifts need no weight, and what is typed is only what was added. */
export const isBodyweight = (card: PlanCard) => card.equipment === 'bodyweight';

/** A typed number, comma or point, or null when it is not one. Never negative. */
export function readNumber(text: string): number | null {
  const t = text.replace(/\s/g, '').replace(',', '.');
  return /^(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : null;
}

/** A set about to be ticked: the numbers may still be missing. */
export type TickedSet = Omit<DoneSet, 'actualReps' | 'weightKg'> & { actualReps: number | null; weightKg: number | null };

/**
 * What a tick on `row` saves. Nothing typed means the plan's number exactly as
 * stored, never there and back through lb. Typed text is read in the unit it was
 * typed in; `unit` (the person's) is only for a draft that does not say.
 */
export function setFrom(row: PlanRow, card: PlanCard, draft: Draft | undefined, unit: Unit, bodyweight: boolean): TickedSet {
  const weightText = draft?.weight?.trim() ?? '';
  const repsText = draft?.reps?.trim() ?? '';
  let weightKg = row.weightKg;
  if (weightText) {
    const typed = readNumber(weightText);
    weightKg = typed === null || (draft?.unit ?? unit) === 'kg' ? typed : Math.round(typed * KG_PER_LB * 100) / 100;
  }
  // Only an empty field means "nothing added": text that does not read is refused, never saved as 0.
  if (weightKg === null && bodyweight && !weightText) weightKg = 0;
  return {
    uid: row.uid,
    exerciseId: card.exerciseId || undefined,
    exerciseName: card.name,
    setNumber: row.setNumber,
    actualReps: repsText ? readNumber(repsText) : row.targetReps || null,
    weightKg,
    targetReps: row.targetReps,
    isWarmup: row.isWarmup,
  };
}

/** kg as the person reads it, grouped: `1,100`, `135`, `82.5`. */
const shown = (kg: number, unit: Unit) =>
  (unit === 'lb' ? kg / KG_PER_LB : kg).toLocaleString('en-US', { maximumFractionDigits: unit === 'lb' ? 1 : 2 });

/** `why` refuses the set; `ask` is a yes-or-no question before saving it. */
export type Verdict = { ok: true } | { ok: false; why: string } | { ask: string };

/** Refuse what cannot be a set; ask about what is probably a typo. Warm-ups are never asked about. */
export function checkSet(
  set: TickedSet,
  card: PlanCard,
  best: { weightKg: number; reps: number } | null | undefined,
  unit: Unit = 'kg',
): Verdict {
  const { actualReps: reps, weightKg: kg } = set;
  if (!reps || !Number.isInteger(reps) || reps < 0) return { ok: false, why: 'Add your reps first.' };
  if (kg === null) return { ok: false, why: 'Add a weight first.' };
  if (reps > MAX_REPS) return { ok: false, why: '500 reps is the most for one set.' };
  if ((kg ?? 0) > MAX_KG) {
    return { ok: false, why: `${unit === 'lb' ? '2,204 lb' : '1,000 kg'} is the most for one set.` };
  }
  if (set.isWarmup) return { ok: true };
  // A best of 0 kg (bodyweight so far) is no yardstick for added weight.
  if ((kg ?? 0) > (best?.weightKg ? 1.5 * best.weightKg : 400)) return { ask: `${shown(kg!, unit)} ${unit}, really?` };
  if (reps > 50) return { ask: `${reps} reps, really?` };
  return { ok: true };
}

/** A ticked set as one short line, in the person's unit. */
export function reads(set: { actualReps: number; weightKg: number }, card: PlanCard, unit: Unit): string {
  const weight = `${shown(set.weightKg, unit)} ${unit}`;
  if (!isBodyweight(card)) return `${weight} × ${set.actualReps}`;
  if (!set.weightKg) return `${set.actualReps} ${set.actualReps === 1 ? 'rep' : 'reps'}`;
  return `+${weight} × ${set.actualReps}`;
}

/** `rows`: typed but not ticked, and good enough to tick. */
export type FinishState =
  | { kind: 'nothing' }
  | { kind: 'unticked'; rows: { card: PlanCard; row: PlanRow }[] }
  | { kind: 'ready' };

/**
 * What Finish should do. `cards` is `bind(...).cards`. Typed rows come first,
 * also with nothing ticked yet: "nothing logged" must not bin typed numbers.
 * A row that would only be asked about counts; one that would be refused does not.
 */
export function finishState(
  cards: { card: PlanCard; rows: { row: PlanRow; set: DoneSet | null }[] }[],
  drafts: Record<string, Draft>,
): FinishState {
  const typed: { card: PlanCard; row: PlanRow }[] = [];
  let ticked = 0;
  for (const { card, rows } of cards) {
    for (const { row, set } of rows) {
      if (set) {
        ticked++;
        continue;
      }
      const draft = drafts[row.uid];
      if (!draft?.weight?.trim() && !draft?.reps?.trim()) continue;
      const verdict = checkSet(setFrom(row, card, draft, draft.unit, isBodyweight(card)), card, null);
      if (!('ok' in verdict) || verdict.ok) typed.push({ card, row });
    }
  }
  if (typed.length) return { kind: 'unticked', rows: typed };
  return ticked ? { kind: 'ready' } : { kind: 'nothing' };
}

/** When a workout with no Finish ended: its last set, or its start. */
export const finishTime = (startedAt: number, lastSetAt: number | null) => Math.max(startedAt, lastSetAt ?? startedAt);

/** Over 3 h without a set: ask "Still going?". */
export const isStale = (startedAt: number, lastSetAt: number | null, now: number) =>
  now - finishTime(startedAt, lastSetAt) > STILL_GOING_MS;

// ── self-check ──────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (v: unknown, m: string) => {
    if (!v) throw new Error(`rules: ${m}`);
  };
  const card: PlanCard = {
    uid: 'c', exerciseId: 'sq', name: 'Squat', primaryMuscle: 'quads', equipment: 'barbell',
    mechanic: 'compound', restSec: 120, sets: [], fromHistory: false,
  };
  const set = (weightKg: number | null, actualReps: number | null): TickedSet =>
    ({ uid: 'r', exerciseName: 'Squat', setNumber: 1, weightKg, actualReps });
  const why = (v: Verdict) => ('why' in v ? v.why : 'ask' in v ? v.ask : 'ok');
  ok(readNumber(' 82,5 ') === 82.5 && readNumber('5.5.5') === null && readNumber('.') === null && readNumber('') === null, 'readNumber');
  ok(why(checkSet(set(1000, 500), card, { weightKg: 900, reps: 1 })) === '500 reps, really?', 'the limits themselves are allowed');
  ok(why(checkSet(set(1000.01, 5), card, null)) === '1,000 kg is the most for one set.', 'over the weight limit');
  ok(why(checkSet(set(150, 50), card, { weightKg: 100, reps: 5 })) === 'ok', '1.5 times and 50 reps do not ask');
  ok(why(checkSet(set(null, 5), card, null)) === 'Add a weight first.' && why(checkSet(set(0, 5), card, null)) === 'ok', 'no weight and zero weight');
  ok(!isStale(0, null, STILL_GOING_MS) && isStale(0, null, STILL_GOING_MS + 1), 'three hours');
  return 'rules ok';
};
