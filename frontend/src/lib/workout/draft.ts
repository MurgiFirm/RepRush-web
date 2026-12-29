'use client';
/**
 * The workout being built, saved on the phone at every change
 * (`reprush_builder_v1`), so it is still there after a look at another tab or a
 * reload. Nothing is sent to the server until Start.
 */
import { useCallback, useRef, useState } from 'react';
import { ask } from '@/components/kit';
import { dropMine, readMine, sameAccount, writeMine } from '../account';
import { routinesApi } from '../api/routines';
import { workoutsApi } from '../api/workouts';
import { getPrefs } from '../feedback';
import { localDay } from '../history-stats';
import { uid } from '../offline/core';
import { applyRest, musclesFor, titleFor, withLastNumbers, withMissing, type RoutineLift, type Split } from './build-plan';
import { allLifts } from './lifts';
import { ensureUids } from './plan';
import type { LivePlan, PlanCard } from './types';

const KEY = 'reprush_builder_v1';

/** Set when the builder is left for the equipment page, so coming back by any way reopens the filters. */
let again = false;
export const filtersAgain = {
  set: () => { again = true; },
  take: () => { const was = again; again = false; return was; },
};

export interface Shape { durationMin: 30 | 45 | 60 | 90; difficulty: 'beginner' | 'intermediate' | 'advanced'; split: Split }
export type From = { kind: 'made' } | { kind: 'routine'; id: number; name: string } | { kind: 'empty' };
export interface BuilderDraft { v: 1; from: From; shape: Shape; plan: LivePlan | null; edited: boolean; madeOn: string }

export interface Routine { id: number; name: string; folderId: number | null; exercises: RoutineLift[] }
export interface Routines {
  folders: { id: number; name: string; isDefault: boolean; routines: Routine[] }[];
  loose: Routine[];
  total: number;
  nextRoutineId: number | null;
}

/** An hour, at the level the person said they are. */
export function firstShape(level?: unknown): Shape {
  const difficulty = level === 'beginner' || level === 'advanced' ? level : 'intermediate';
  return { durationMin: 60, difficulty, split: 'auto' };
}

export const readDraft = (): BuilderDraft | null => {
  const d = readMine<BuilderDraft | null>(KEY, null);
  return d?.v === 1 && d.shape && (!d.plan || Array.isArray(d.plan.exercises)) ? d : null;
};
export const writeDraft = (d: BuilderDraft) => { writeMine(KEY, d); };
export const clearDraft = () => dropMine(KEY);

const draftOf = (from: From, shape: Shape, plan: LivePlan | null, edited = false): BuilderDraft =>
  ({ v: 1, from, shape, plan, edited, madeOn: localDay(new Date()) });

/** The person's own rest replaces each lift's only once they have changed it. */
const ownRest = (plan: LivePlan) => {
  const { defaultRest } = getPrefs();
  return defaultRest === 120 ? plan : applyRest(plan, defaultRest);
};

async function generate(shape: Shape): Promise<BuilderDraft> {
  const { data } = await workoutsApi.generate({
    durationMin: shape.durationMin, difficulty: shape.difficulty, muscles: musclesFor(shape.split),
  });
  if (!Array.isArray(data?.exercises)) throw new Error('not a workout');
  const plan = ensureUids({ ...data, title: titleFor(shape.split, data.title) });
  return draftOf({ kind: 'made' }, shape, ownRest(plan));
}

async function fromRoutine(id: number, shape: Shape): Promise<BuilderDraft> {
  const [{ data }, { data: lists }, known] = await Promise.all([
    workoutsApi.fromRoutine(id), routinesApi.routines(), allLifts(),
  ]);
  if (!Array.isArray(data?.exercises)) throw new Error('not a workout');
  const all: Routines = lists;
  const routine = [...all.folders.flatMap((f) => f.routines), ...all.loose].find((r) => r.id === id);
  let plan = ensureUids({ ...data, title: routine?.name ?? data.title });
  if (routine) plan = withMissing(plan, routine.exercises, known);
  if (getPrefs().copyLastNumbers) {
    const { data: sessions } = await workoutsApi.getSessions();
    const last = (sessions as any[]).find((s) => s.routineId === id && s.completedAt);
    if (last) plan = withLastNumbers(plan, last.sets ?? []);
  }
  return draftOf({ kind: 'routine', id, name: routine?.name ?? plan.title }, shape, ownRest(plan));
}

/** "Your changes go away." False when the person keeps theirs. */
export async function mayReplace(draft: BuilderDraft | null): Promise<boolean> {
  if (!draft?.edited || !draft.plan?.exercises.length) return true;
  const a = await ask({
    title: 'Start over?', body: `Your changes to ${draft.plan.title.toLowerCase()} go away.`, yes: 'Start over', no: 'Keep mine',
  });
  return a === 'yes';
}

/** The way in for other pages: put a list of lifts in the builder. False when the person kept theirs. */
export async function fillBuilder(w: {
  title: string;
  lifts: { exerciseId: string | null; name: string; restSec?: number; sets: { weightKg: number | null; reps: number }[] }[];
}): Promise<boolean> {
  const have = readDraft();
  if (!(await mayReplace(have))) return false;
  const known = await allLifts();
  const exercises: PlanCard[] = w.lifts.map((l) => {
    const lift = l.exerciseId ? known[l.exerciseId] : undefined;
    const card = uid();
    return {
      uid: card,
      exerciseId: l.exerciseId ?? '',
      name: l.name,
      primaryMuscle: lift?.primary[0] ?? '',
      equipment: lift?.equipment ?? '',
      mechanic: lift?.mechanic ?? null,
      restSec: l.restSec ?? lift?.restSec ?? getPrefs().defaultRest,
      sets: l.sets.map((s, j) => ({ uid: `${card}r${j}`, setNumber: j + 1, isWarmup: false, targetReps: s.reps, weightKg: s.weightKg })),
      fromHistory: true,
    };
  });
  // Edited, so opening Train does not build over what was asked for.
  writeDraft(draftOf({ kind: 'made' }, have?.shape ?? firstShape(), { title: w.title, editedAt: Date.now(), exercises }, true));
  return true;
}

export function useBuilder(level?: unknown) {
  const [draft, setDraft] = useState<BuilderDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  /** The last thing asked for wins. */
  const job = useRef(0);

  const show = useCallback((d: BuilderDraft) => { writeDraft(d); setDraft(d); }, []);
  const current = () => readDraft() ?? draftOf({ kind: 'empty' }, firstShape(level), null);

  /** What is already on the phone, shown as it is. */
  const restore = useCallback(() => {
    const d = readDraft();
    setDraft(d);
    setLoading(false);
    return d;
  }, []);

  const run = async (make: (shape: Shape) => Promise<BuilderDraft>, shape?: Shape) => {
    const mine = ++job.current;
    const same = sameAccount();
    setLoading(true);
    setFailed(false);
    try {
      const made = await make(shape ?? current().shape);
      if (mine === job.current && same()) show(made);
      return true;
    } catch {
      if (mine === job.current) {
        setFailed(true);
        setDraft(readDraft());
      }
      return false;
    } finally {
      if (mine === job.current) setLoading(false);
    }
  };

  return {
    draft,
    loading,
    failed,
    restore,
    build: (shape?: Shape) => run(generate, shape),
    openRoutine: (id: number) => run((shape) => fromRoutine(id, shape)),
    /** Keep a choice without rebuilding. */
    setShape: (shape: Shape) => show({ ...current(), shape }),
    /** One change to the plan, written at once. An edit that changes nothing writes nothing. */
    edit: (change: (p: LivePlan) => LivePlan) => {
      const d = readDraft() ?? draftOf({ kind: 'empty' }, firstShape(level), null);
      const plan = d.plan ?? { title: 'Workout', editedAt: 0, exercises: [] };
      const next = change(plan);
      if (next !== plan) show({ ...d, plan: next, edited: true });
    },
    /** An empty workout to add lifts to, which works with no signal. */
    startOver: () => {
      job.current++;
      setFailed(false);
      setLoading(false);
      show(draftOf({ kind: 'empty' }, current().shape, { title: 'Workout', editedAt: 0, exercises: [] }, true));
    },
  };
}

export type Builder = ReturnType<typeof useBuilder>;
