/**
 * The shapes of a running workout (contracts/workout.md, "What is true").
 *
 * One set is one plan row, named by `uid`: never "set 3 of squat". That is why
 * rows can be added, removed and reordered without rewriting logged sets, and
 * why the same lift can be in a workout twice.
 *
 * Types only. The files in this folder that import from here use `import type`,
 * so Node can run them without a bundler (tools/checks/workout-logic.mjs).
 */

export interface PlanRow {
  uid: string;
  /** 1, 2, 3 within its card. For show and for pre-v3 sets; identity is `uid`. */
  setNumber: number;
  isWarmup: boolean;
  targetReps: number;
  weightKg: number | null;
}

export interface PlanCard {
  uid: string;
  /** `''` for a lift known only by name. */
  exerciseId: string;
  name: string;
  primaryMuscle: string;
  equipment: string;
  mechanic: 'compound' | 'isolation' | null;
  restSec: number;
  sets: PlanRow[];
  fromHistory: boolean;
}

export interface LivePlan {
  title: string;
  exercises: PlanCard[];
  /** ms. The later plan wins whole when two differ (merge.ts). */
  editedAt: number;
  /** Whatever else the server put there is carried along untouched. */
  [other: string]: unknown;
}

/** What a card needs from a catalog entry; `CatalogExercise` fits it. */
export interface Lift {
  id: string;
  name: string;
  primary: string[];
  equipment: string;
  mechanic: 'compound' | 'isolation' | null;
  restSec: number;
  repMin: number;
  repMax: number;
}

export interface DoneSet {
  /** The row's `uid`; `srv-<id>` for a server set this phone did not tick. */
  uid: string;
  id?: number;
  exerciseId?: string;
  exerciseName: string;
  setNumber: number;
  actualReps: number;
  weightKg: number;
  targetReps?: number;
  isWarmup?: boolean;
  rpe?: number;
  loggedAt?: number;
  editedAt?: number;
}

/** What is typed but not ticked. Text as typed, in the unit it was typed in. */
export interface Draft {
  weight?: string;
  reps?: string;
  unit: 'kg' | 'lb';
  at: number;
}

export interface WorkingCopy {
  v: 1;
  sessionId: number;
  plan: LivePlan;
  /** By row `uid`. */
  drafts: Record<string, Draft>;
  focus: { row: string; field: 'weight' | 'reps' } | null;
  notes: string;
  notesAt: number;
  tab: string;
  at: number;
}
