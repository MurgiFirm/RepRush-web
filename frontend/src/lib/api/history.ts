/**
 * Finished workouts and the lifts in them. Contract: `contracts/social-screens.md`.
 *
 * No sample data anywhere in this file: it is people's training. Changes go through `lib/offline`.
 */
import { workoutsApi } from './workouts';
import { ranksApi } from './ranks';
import { httpStatus } from './people';
import type { Rank } from '../ranks';

export type PastRow = {
  id: number; workoutType: string | null; date: string; startedAt: string; completedAt: string;
  durationSec: number | null; totalVolume: number; totalSets: number; warmupSets: number; totalReps: number;
  exerciseCount: number; exercises: { name: string; sets: number; topWeight: number; volume: number }[];
  prs: string[]; notes: string | null;
};
export type PastSet = {
  id: number; sessionId: number; exerciseName: string; exerciseId: string | null; setNumber: number;
  targetReps: number | null; actualReps: number; weightKg: number; isWarmup: boolean; rpe: number | null; loggedAt: string;
};
export type PastWorkout = {
  id: number; workoutType: string | null; startedAt: string; completedAt: string | null; notes: string | null;
  caption: string | null; privacy: string | null; tracked: boolean; routineId: number | null; sets: PastSet[];
  durationSec: number | null; totalVolume: number; totalSets: number; warmupSets: number;
  exercises: { name: string; sets: number; topWeight: number; e1rm: number; volume: number }[];
  records: { name: string; weightKg: number }[];
  vsLast: { date: string; volumeDelta: number; setsDelta: number } | null;
};
export type LiftRow = {
  key: string; exerciseId: string | null; name: string; times: number; bestKg: number; lastAt: string; rank: Rank | null;
};
export type LiftDay = {
  /** Null, with no `sets`, for a lift that has no id: the server keeps those by name only. */
  sessionId: number | null; date: string;
  sets: { setNumber: number; weightKg: number; reps: number; isWarmup: boolean; rpe: number | null }[];
  topWeightKg: number; e1rm: number; volumeKg: number; totalReps: number | null; workingSets: number; isPR: boolean;
};
export type Lift = {
  exerciseId: string | null; name: string;
  /** Newest first. */
  sessions: LiftDay[];
  best: { weightKg: number; reps: number; e1rm: number } | null;
  totals: { sessions: number; sets: number; reps: number | null; volumeKg: number } | null;
};

const BY_NAME = 'name:';
type NamePoint = { date: string; topWeight: number; e1rm: number; volume: number; reps: number; sets: number; isPR: boolean };

export const historyApi = {
  /** Newest first. */
  all: (): Promise<{ data: PastRow[] }> => workoutsApi.getSessionHistory(),

  /** A missing workout answers 200 with nothing, and its summary 404. */
  async one(id: number): Promise<{ data: PastWorkout | null }> {
    const [session, summary] = await Promise.all([
      workoutsApi.getSession(id),
      workoutsApi.getSessionSummary(id).catch((e) => {
        if (httpStatus(e) === 404) return null;
        throw e;
      }),
    ]);
    if (!session.data || !summary) return { data: null };
    const { durationSec, totalVolume, totalSets, warmupSets, exercises, prsHit, vsLast } = summary.data;
    return { data: { ...session.data, durationSec, totalVolume, totalSets, warmupSets, exercises, records: prsHit, vsLast } };
  },

  async lifts(): Promise<{ data: LiftRow[] }> {
    const [done, ranked] = await Promise.all([workoutsApi.getExercises(), ranksApi.exercises()]);
    const byName = new Map<string, { exerciseId: string; rank: Rank }>(
      ranked.data.map((r: { name: string; exerciseId: string; rank: Rank }) => [r.name.trim().toLowerCase(), r]),
    );
    return {
      data: done.data.map((x: { name: string; sessions: number; bestWeight: number; lastDate: string }) => {
        const r = byName.get(x.name.trim().toLowerCase());
        return {
          key: r?.exerciseId ?? BY_NAME + x.name, exerciseId: r?.exerciseId ?? null, name: x.name,
          times: x.sessions, bestKg: x.bestWeight, lastAt: x.lastDate, rank: r?.rank ?? null,
        };
      }),
    };
  },

  /** `key` is from `lifts()`, or any catalog exercise id. Null when it was never done. */
  async lift(key: string): Promise<{ data: Lift | null }> {
    if (!key.startsWith(BY_NAME)) {
      const { data } = await workoutsApi.progress(key);
      return { data: data.sessions.length ? data : null };
    }
    const name = key.slice(BY_NAME.length);
    const points: NamePoint[] = (await workoutsApi.getExerciseHistory(name)).data;
    if (!points.length) return { data: null };
    const sessions: LiftDay[] = points.map((p) => ({
      sessionId: null, date: p.date, sets: [], topWeightKg: p.topWeight, e1rm: p.e1rm, volumeKg: p.volume,
      totalReps: null, workingSets: p.sets, isPR: p.isPR,
    })).reverse();
    const top = points.reduce((b, p) => (p.topWeight > b.topWeight ? p : b));
    return {
      data: {
        exerciseId: null, name, sessions,
        best: { weightKg: top.topWeight, reps: top.reps, e1rm: Math.max(...points.map((p) => p.e1rm)) },
        totals: {
          sessions: points.length, reps: null,
          sets: points.reduce((n, p) => n + p.sets, 0), volumeKg: points.reduce((n, p) => n + p.volume, 0),
        },
      },
    };
  },
};
