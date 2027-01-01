/**
 * Ranks and leagues.
 */
import api from './client';
import type { Rank } from '../ranks';
import { fillCheck, fillLeague, fillLift, fillOverview, type RawLeague, type RawLift, type RawOverview } from './ranks-fill';

// ─── Shapes (docs/v3/contracts/strength.md 5 and 8) ───────────────────────────
export type Need = 'sex' | 'bodyweight';
/** What the rank engine scales against: pass `user` from `useAuth()`. */
export type Me = { sex?: string | null; weightKg?: number | null } | null;
/** `weight` is in the unit of the key it sits under. 0 means the body alone. */
export type Load = { weight: number; reps: number };

export type NextTarget = {
  rank: Rank;
  percentile: number;
  /** 0 to 100, through the current division. */
  progress: number;
  /** True when the weight is added to the person's own. */
  bodyweight: boolean;
  loads: { kg: Load; lb: Load };
  /** Absent until the server sends it. */
  need?: { e1rmKg: number; offsetKg: number; factor: number };
  weightKg: number | null;
  reps: number;
};

export type Drop =
  | { reason: 'bodyweight'; from: Rank; fromKg: number; toKg: number }
  | { reason: 'break'; from: Rank; days: number };

export type ExerciseRank = {
  exerciseId: string;
  name: string;
  primaryMuscle: string;
  equipment: string;
  rank: Rank;
  bestE1rm: number;
  bestWeightKg: number;
  bestReps: number;
  lastTrainedAt: string;
  sets: number;
  next: NextTarget | null;
  drop: Drop | null;
};

export type MuscleRank = {
  muscleId: string;
  label: string;
  group: string;
  view: string;
  size: number;
  rank: Rank;
  exercises: number;
  lastTrainedAt: string | null;
  /** 0 to 1, the share of the earned percentile held back by time off. */
  decay: number;
  drop: Drop | null;
};

export type RankOverview = {
  bodyrank: {
    rank: Rank;
    predicted: boolean;
    placements: { done: number; required: number };
    musclesTrained: number;
    weeklyLp: number;
    drop: Drop | null;
  };
  muscles: MuscleRank[];
  exercises: ExerciseRank[];
  /** ISO times of every band crossed, oldest first. */
  rankUps: string[];
  categories: { category: string; rank: Rank; count: number }[];
  needs: Need[];
  waitingLifts: number;
};

export type LiftDetail = {
  exercise: {
    id: string;
    name: string;
    primary: string[];
    secondary: string[];
    equipment: string;
    category: string;
    mechanic: string | null;
    repMin: number;
    repMax: number;
  };
  rank: ExerciseRank | null;
  history: { at: string; weightKg: number; reps: number; e1rm: number }[];
  next: NextTarget | null;
  needs: Need[];
  nextState: 'needs' | 'unranked' | 'climbing' | 'top';
};

export type LeagueRow = {
  userId: number | null;
  name: string;
  username: string | null;
  avatarId: string | null;
  profileImage: string | null;
  weeklyLp: number;
  rank: Rank;
  you: boolean;
  /** From 1. */
  position: number;
};

export type League = {
  league: { index: number; name: 'Copper' | 'Iron' | 'Steel' | 'Chrome' | 'Tungsten'; up: string | null; down: string | null };
  /** Count down to this; at zero, load again. */
  endsAt: string;
  promoteTop: number;
  demoteBottom: number;
  rows: LeagueRow[];
  season: { week: string; endsAt: string };
  division: { index: number; size: number };
};

export type RankCheck = {
  rank: Rank;
  e1rm: number;
  next: { rank: Rank; loads: NextTarget['loads']; bodyweight: boolean } | null;
};

// ─── Ranks ────────────────────────────────────────────────────────────────────
export const ranksApi = {
  me: () => api.get('/ranks/me'),
  exercises: () => api.get('/ranks/exercises'),
  bodygraph: () => api.get('/ranks/bodygraph'),
  exercise: (id: string) => api.get(`/ranks/exercise/${encodeURIComponent(id)}`),
  leagues: () => api.get('/ranks/leagues'),
  /** Calculator's `Save Rank` — logs the lift, because ranks derive from sets. */
  record: (body: { exerciseId: string; weightKg: number; reps: number }) =>
    api.post('/ranks/record', body),
  /** Public — onboarding ranks a lift before the account exists. */
  calculate: (body: {
    exerciseId: string;
    weightKg: number;
    reps: number;
    bodyweightKg: number;
    sex?: string;
    age?: number;
  }) => api.post('/ranks/calculate', body),

  // The calls above answer as the server does today; the ones below fill in the contract.
  overview: async (me: Me): Promise<{ data: RankOverview }> =>
    ({ data: fillOverview((await api.get<RawOverview>('/ranks/me')).data, me) }),
  lift: async (id: string, me: Me): Promise<{ data: LiftDetail }> =>
    ({ data: fillLift((await api.get<RawLift>(`/ranks/exercise/${encodeURIComponent(id)}`)).data, me) }),
  league: async (): Promise<{ data: League }> =>
    ({ data: fillLeague((await api.get<RawLeague>('/ranks/leagues')).data) }),
  check: async (b: {
    exerciseId: string;
    weightKg: number;
    reps: number;
    bodyweightKg: number;
    sex?: string;
    age?: number;
  }): Promise<{ data: RankCheck }> =>
    ({ data: fillCheck((await api.post<{ rank: Rank; e1rm: number }>('/ranks/calculate', b)).data, b) }),
};
