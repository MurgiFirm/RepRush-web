/**
 * The *data* behind the dev seeder — pure, deterministic, and testable.
 *
 * It exists apart from `dev-seed.ts` for two reasons: the interesting part of
 * seeding is the shape of the history (progressive overload, a streak that
 * actually computes, sessions that land on plausible evenings), and that part
 * is worth a runnable check without a database. `dev-seed.ts` is then only
 * plumbing — it turns these objects into rows.
 *
 * Everything is driven by a fixed PRNG seed, so two runs produce byte-identical
 * fixtures. That is deliberate: a bug you find while testing against seeded
 * data is reproducible after a re-seed, and a diff of two runs is empty.
 *
 * Nothing here imports Nest, TypeORM or the app. Keep it that way.
 */

/** Every seeded account shares one password; see `dev-seed.ts` for the gating. */
export const DEV_PASSWORD = 'TestRush@2025';

/**
 * The marker that makes the seeder safe to re-run: it owns, and will delete,
 * every row belonging to a user whose email ends in this. A real account can
 * never match, so re-seeding cannot touch anyone's actual data.
 */
export const DEV_DOMAIN = '@reprush.test';

// ── the exercise vocabulary ──────────────────────────────────────────
// Real catalog ids (backend/data/exercises.json), because the Bodygraph, the
// per-muscle ranks and the equipment icons all key off `exerciseId` and
// `primaryMuscle`. An invented id seeds a history that renders as blank
// anatomy, which is the opposite of a useful fixture.

interface ExerciseDef {
  exerciseId: string;
  name: string;
  primaryMuscle: string;
  equipment: string;
  mechanic: 'compound' | 'isolation';
  restSec: number;
  /** Working weight in kg for a strength factor of 1.0 at week 0. */
  baseKg: number;
  reps: number;
  /** Bodyweight movements are logged at 0 kg, as the app expects. */
  bodyweight?: boolean;
}

const EX = {
  bench: {
    exerciseId: 'Barbell_Bench_Press_-_Medium_Grip',
    name: 'Barbell Bench Press - Medium Grip',
    primaryMuscle: 'mid_chest',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 180,
    baseKg: 70,
    reps: 8,
  },
  incline: {
    exerciseId: 'Barbell_Incline_Bench_Press_-_Medium_Grip',
    name: 'Barbell Incline Bench Press - Medium Grip',
    primaryMuscle: 'upper_chest',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 150,
    baseKg: 52.5,
    reps: 9,
  },
  tricep: {
    exerciseId: 'Cable_Rope_Overhead_Triceps_Extension',
    name: 'Cable Rope Overhead Triceps Extension',
    primaryMuscle: 'triceps',
    equipment: 'cable',
    mechanic: 'isolation',
    restSec: 90,
    baseKg: 25,
    reps: 12,
  },
  lateral: {
    exerciseId: 'Cable_Seated_Lateral_Raise',
    name: 'Cable Seated Lateral Raise',
    primaryMuscle: 'side_delt',
    equipment: 'cable',
    mechanic: 'isolation',
    restSec: 75,
    baseKg: 12,
    reps: 14,
  },
  deadlift: {
    exerciseId: 'Barbell_Deadlift',
    name: 'Barbell Deadlift',
    primaryMuscle: 'lower_back',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 210,
    baseKg: 120,
    reps: 5,
  },
  row: {
    exerciseId: 'Bent_Over_Barbell_Row',
    name: 'Bent Over Barbell Row',
    primaryMuscle: 'upper_back',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 150,
    baseKg: 65,
    reps: 10,
  },
  pulldown: {
    exerciseId: 'Close-Grip_Front_Lat_Pulldown',
    name: 'Close-Grip Front Lat Pulldown',
    primaryMuscle: 'lats',
    equipment: 'cable',
    mechanic: 'compound',
    restSec: 120,
    baseKg: 55,
    reps: 11,
  },
  curl: {
    exerciseId: 'Incline_Dumbbell_Curl',
    name: 'Incline Dumbbell Curl',
    primaryMuscle: 'biceps',
    equipment: 'dumbbell',
    mechanic: 'isolation',
    restSec: 90,
    baseKg: 14,
    reps: 12,
  },
  facepull: {
    exerciseId: 'Face_Pull',
    name: 'Face Pull',
    primaryMuscle: 'rear_delt',
    equipment: 'cable',
    mechanic: 'isolation',
    restSec: 75,
    baseKg: 22,
    reps: 15,
  },
  squat: {
    exerciseId: 'Barbell_Squat',
    name: 'Barbell Squat',
    primaryMuscle: 'quads',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 210,
    baseKg: 100,
    reps: 6,
  },
  rdl: {
    exerciseId: 'Romanian_Deadlift',
    name: 'Romanian Deadlift',
    primaryMuscle: 'hamstrings',
    equipment: 'barbell',
    mechanic: 'compound',
    restSec: 150,
    baseKg: 85,
    reps: 9,
  },
  legpress: {
    exerciseId: 'Leg_Press',
    name: 'Leg Press',
    primaryMuscle: 'quads',
    equipment: 'machine',
    mechanic: 'compound',
    restSec: 120,
    baseKg: 160,
    reps: 12,
  },
  calf: {
    exerciseId: 'Calf_Press',
    name: 'Calf Press',
    primaryMuscle: 'calves',
    equipment: 'machine',
    mechanic: 'isolation',
    restSec: 60,
    baseKg: 90,
    reps: 15,
  },
  plank: {
    exerciseId: 'Plank',
    name: 'Plank',
    primaryMuscle: 'abs',
    equipment: 'bodyweight',
    mechanic: 'isolation',
    restSec: 60,
    baseKg: 0,
    reps: 60,
    bodyweight: true,
  },
} as const satisfies Record<string, ExerciseDef>;

type ExKey = keyof typeof EX;

/** The four day types the seeded programs rotate through. */
const TEMPLATES: { type: string; exercises: ExKey[] }[] = [
  { type: 'Push', exercises: ['bench', 'incline', 'lateral', 'tricep'] },
  { type: 'Pull', exercises: ['deadlift', 'pulldown', 'row', 'curl', 'facepull'] },
  { type: 'Legs', exercises: ['squat', 'rdl', 'legpress', 'calf'] },
  { type: 'Upper', exercises: ['bench', 'pulldown', 'lateral', 'curl', 'plank'] },
];

// ── determinism ──────────────────────────────────────────────────────

/**
 * mulberry32. A named, fixed-seed PRNG rather than `Math.random()` so the
 * fixtures are reproducible — see the file header.
 */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to the nearest 2.5kg, the smallest plate pair anyone actually loads. */
const plate = (kg: number) => Math.round(kg / 2.5) * 2.5;

// ── the shapes `dev-seed.ts` turns into rows ─────────────────────────

export interface FixtureSet {
  setNumber: number;
  isWarmup: boolean;
  targetReps: number;
  actualReps: number;
  weightKg: number;
  rpe: number;
}

export interface FixtureExercise {
  exerciseId: string;
  name: string;
  primaryMuscle: string;
  equipment: string;
  mechanic: 'compound' | 'isolation';
  restSec: number;
  sets: FixtureSet[];
}

export interface FixtureSession {
  /** Days before today. 0 is today; the seeder turns this into a date. */
  dayOffset: number;
  workoutType: string;
  durationMin: number;
  exercises: FixtureExercise[];
  /** Set only on sessions that are also posts. */
  caption?: string;
  /** `friends` or `discovery` makes the session a post; absent keeps it private. */
  privacy?: 'friends' | 'discovery';
  notes?: string;
}

export interface FixtureProfile {
  email: string;
  name: string;
  username: string;
  /** Multiplies every base weight: 1.0 is the reference lifter. */
  strength: number;
  sex: 'male' | 'female';
  heightCm: number;
  weightKg: number;
  birthDate: string;
  bio: string;
  /** How many weeks of history, and how many sessions in each. */
  weeks: number;
  perWeek: number;
  /** A trailing run of consecutive training days, for a visible streak. */
  streakDays: number;
  /**
   * `avatarId` is read straight back as a `MascotPose`
   * (`components/ui/user-avatar.tsx`), so it must be one of the six pose
   * names. Anything else renders `undefined` inside `<Mascot>` and takes the
   * whole shell down with it — which is how this was found.
   */
  avatarId: 'idle' | 'cheer' | 'flex' | 'fire' | 'sleep' | 'sad';
}

const CAPTIONS = [
  'Felt heavy today but it moved.',
  'Top set went up clean. Finally.',
  'Short on time, kept the compounds.',
  'Elbows behaving, pressed pain-free.',
  'Legs are done. Stairs are a problem now.',
  'Back felt thick after the rows.',
  'New best on the last set.',
  'Deload week, nothing heroic.',
  'Early session before work.',
  'Pump was unreasonable.',
];

const NOTES = [
  'Bench felt off, shoulder tight on the second set.',
  'Added a back-off set.',
  'Gym was packed, swapped the order.',
];

/**
 * Which days this profile trained, as offsets back from today.
 *
 * Two regimes, and the split matters: a trailing run of consecutive days so
 * `streakWithFreezes` has something to report, then a realistic 3–4 day week
 * going back through history. A uniform 4-day week produces a streak of 2,
 * which makes the whole streak UI look broken when it is in fact correct.
 *
 * Today is deliberately left untrained so Home shows a fresh suggestion rather
 * than a finished day.
 */
export function trainingDays(profile: FixtureProfile): number[] {
  const days: number[] = [];
  for (let i = 1; i <= profile.streakDays; i += 1) days.push(i);

  // The week-shaped history starts after the run, with a gap so the run reads
  // as a run rather than merging into it.
  const start = profile.streakDays + 2;
  const within = profile.perWeek >= 4 ? [0, 1, 3, 4] : [0, 2, 4];
  for (let week = 0; ; week += 1) {
    const base = start + week * 7;
    if (base > profile.weeks * 7) break;
    for (const d of within) {
      const offset = base + d;
      if (offset <= profile.weeks * 7) days.push(offset);
    }
  }
  return Array.from(new Set(days)).sort((a, b) => a - b);
}

/**
 * The whole training history for one profile, oldest session first.
 *
 * Weights climb with the week index rather than the session index, so a week
 * of sessions shares a working weight the way a real block does, and the
 * trend lines on Home and Progress have a slope instead of noise.
 */
export function buildSessions(profile: FixtureProfile, seed: number): FixtureSession[] {
  const rand = prng(seed);
  const days = trainingDays(profile).sort((a, b) => b - a); // oldest first
  const sessions: FixtureSession[] = [];

  days.forEach((dayOffset, index) => {
    const template = TEMPLATES[index % TEMPLATES.length];
    // Week 0 is the oldest. Progression is per week, ~1.2% compounding, which
    // over 13 weeks is the ~17% a real novice block puts on.
    const week = Math.floor((profile.weeks * 7 - dayOffset) / 7);
    const progression = 1 + 0.012 * week;

    const exercises: FixtureExercise[] = template.exercises.map((key) => {
      const def: ExerciseDef = EX[key];
      const working = def.bodyweight
        ? 0
        : plate(def.baseKg * profile.strength * progression * (0.97 + rand() * 0.06));
      const sets: FixtureSet[] = [];
      let setNumber = 1;

      // Warm-ups on compounds only. Nobody warms up for a lateral raise, and
      // seeding one makes the set list look wrong to anyone who lifts.
      if (def.mechanic === 'compound' && !def.bodyweight) {
        for (const fraction of [0.5, 0.75]) {
          sets.push({
            setNumber: setNumber++,
            isWarmup: true,
            targetReps: def.reps,
            actualReps: def.reps,
            weightKg: plate(working * fraction),
            rpe: 5,
          });
        }
      }

      const workingSets = def.mechanic === 'compound' ? 3 : 3;
      for (let i = 0; i < workingSets; i += 1) {
        // Reps drop a little across sets, which is what fatigue looks like and
        // what makes the e1rm of set 1 the one that matters.
        const drop = i === 0 ? 0 : Math.round(rand() * 2);
        sets.push({
          setNumber: setNumber++,
          isWarmup: false,
          targetReps: def.reps,
          actualReps: Math.max(1, def.reps - drop),
          weightKg: working,
          rpe: Math.min(10, 7 + i * 0.5 + (rand() < 0.3 ? 0.5 : 0)),
        });
      }
      return {
        exerciseId: def.exerciseId,
        name: def.name,
        primaryMuscle: def.primaryMuscle,
        equipment: def.equipment,
        mechanic: def.mechanic,
        restSec: def.restSec,
        sets,
      };
    });

    // About a third of sessions are posts, so both feeds have content without
    // every single session being shared.
    const roll = rand();
    const posted = roll < 0.34;
    sessions.push({
      dayOffset,
      workoutType: template.type,
      durationMin: 52 + Math.round(rand() * 26),
      exercises,
      ...(posted
        ? {
            caption: CAPTIONS[Math.floor(rand() * CAPTIONS.length)],
            privacy: roll < 0.2 ? ('discovery' as const) : ('friends' as const),
          }
        : {}),
      ...(rand() < 0.12 ? { notes: NOTES[Math.floor(rand() * NOTES.length)] } : {}),
    });
  });

  return sessions;
}

/**
 * The cohort. One loaded account to test against, an admin to reach the admin
 * panel, and enough friends that the leaderboard has an order, the Friends feed
 * has posts, and both halves of the request flow (incoming and outgoing) are
 * on screen without having to create an account to try them.
 */
export const HERO: FixtureProfile = {
  email: `test${DEV_DOMAIN}`,
  name: 'Rush Tester',
  username: 'rushtester',
  strength: 1,
  sex: 'male',
  heightCm: 178,
  weightKg: 82,
  birthDate: '1997-04-12',
  bio: 'Seeded account. Everything on this profile exists to be poked at.',
  weeks: 13,
  perWeek: 4,
  streakDays: 8,
  avatarId: 'flex',
};

export const FRIENDS: FixtureProfile[] = [
  {
    email: `maya${DEV_DOMAIN}`,
    name: 'Maya Rahman',
    username: 'mayalifts',
    strength: 0.78,
    sex: 'female',
    heightCm: 165,
    weightKg: 61,
    birthDate: '1995-09-02',
    bio: 'Powerlifting, mostly. Deadlift day is the best day.',
    weeks: 9,
    perWeek: 4,
    streakDays: 5,
    avatarId: 'cheer',
  },
  {
    email: `arif${DEV_DOMAIN}`,
    name: 'Arif Hossain',
    username: 'arifh',
    strength: 1.18,
    sex: 'male',
    heightCm: 183,
    weightKg: 94,
    birthDate: '1992-01-23',
    bio: 'Big three and nothing else.',
    weeks: 9,
    perWeek: 3,
    streakDays: 3,
    avatarId: 'fire',
  },
  {
    email: `nadia${DEV_DOMAIN}`,
    name: 'Nadia Islam',
    username: 'nadiai',
    strength: 0.62,
    sex: 'female',
    heightCm: 158,
    weightKg: 54,
    birthDate: '2000-06-30',
    bio: 'Started in March. Still here.',
    weeks: 8,
    perWeek: 3,
    streakDays: 2,
    avatarId: 'idle',
  },
  {
    email: `tanvir${DEV_DOMAIN}`,
    name: 'Tanvir Ahmed',
    username: 'tanvira',
    strength: 1.05,
    sex: 'male',
    heightCm: 175,
    weightKg: 79,
    birthDate: '1994-11-11',
    bio: 'Chasing a 180 deadlift.',
    weeks: 9,
    perWeek: 4,
    streakDays: 6,
    avatarId: 'flex',
  },
  {
    email: `priya${DEV_DOMAIN}`,
    name: 'Priya Das',
    username: 'priyad',
    strength: 0.7,
    sex: 'female',
    heightCm: 162,
    weightKg: 58,
    birthDate: '1998-02-19',
    bio: 'Hybrid training. Runs more than she lifts.',
    weeks: 8,
    perWeek: 3,
    streakDays: 1,
    avatarId: 'cheer',
  },
  {
    email: `sakib${DEV_DOMAIN}`,
    name: 'Sakib Khan',
    username: 'sakibk',
    strength: 0.92,
    sex: 'male',
    heightCm: 171,
    weightKg: 74,
    birthDate: '1996-08-08',
    bio: 'Back after two years off.',
    weeks: 8,
    perWeek: 3,
    streakDays: 4,
    avatarId: 'idle',
  },
];

export const ADMIN: FixtureProfile = {
  email: `admin${DEV_DOMAIN}`,
  name: 'Dev Admin',
  username: 'devadmin',
  strength: 0.85,
  sex: 'male',
  heightCm: 176,
  weightKg: 80,
  birthDate: '1990-03-15',
  bio: 'Seeded admin, for the admin panel.',
  weeks: 4,
  perWeek: 3,
  streakDays: 2,
  avatarId: 'fire',
};

/**
 * The routines the hero owns, mirroring the templates their history was built
 * from — so "today's workout" suggests a day of their own program and the
 * builder opens on something real.
 */
export function heroRoutines(strength = 1) {
  return TEMPLATES.map((template, i) => ({
    name: template.type,
    sortOrder: i,
    exercises: template.exercises.map((key) => {
      const def: ExerciseDef = EX[key];
      const working = def.bodyweight ? null : plate(def.baseKg * strength * 1.15);
      return {
        exerciseId: def.exerciseId,
        name: def.name,
        notes: null as string | null,
        restSec: def.restSec,
        sets: Array.from({ length: def.mechanic === 'compound' ? 3 : 3 }, () => ({
          weightKg: working,
          reps: def.reps,
        })),
      };
    }),
  }));
}

/**
 * The `plan` blob a session carries. It mirrors `GeneratedWorkout` on the
 * client (`app/(tabs)/workout/page.tsx`), which is what the session and
 * summary screens read — a different shape here renders an empty plan.
 */
export function planFor(session: FixtureSession) {
  const totals = new Map<string, number>();
  for (const ex of session.exercises) {
    const working = ex.sets.filter((s) => !s.isWarmup).length;
    totals.set(ex.primaryMuscle, (totals.get(ex.primaryMuscle) ?? 0) + working);
  }
  const sum = Array.from(totals.values()).reduce((a, b) => a + b, 0) || 1;
  return {
    title: session.workoutType,
    durationMin: session.durationMin,
    estimatedSec: session.durationMin * 60,
    focus: Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([muscleId, n]) => ({ muscleId, label: muscleId, share: n / sum })),
    exercises: session.exercises.map((ex) => ({
      exerciseId: ex.exerciseId,
      name: ex.name,
      primaryMuscle: ex.primaryMuscle,
      equipment: ex.equipment,
      mechanic: ex.mechanic,
      restSec: ex.restSec,
      fromHistory: true,
      sets: ex.sets.map((s) => ({
        setNumber: s.setNumber,
        isWarmup: s.isWarmup,
        targetReps: s.targetReps,
        weightKg: s.weightKg || null,
      })),
    })),
  };
}

/** The heaviest working single-set e1rm per lift, for the PR table. */
export function topLifts(sessions: FixtureSession[]) {
  const best = new Map<string, { weightKg: number; reps: number; dayOffset: number }>();
  for (const session of sessions) {
    for (const ex of session.exercises) {
      for (const set of ex.sets) {
        if (set.isWarmup || set.weightKg <= 0) continue;
        const current = best.get(ex.exerciseId);
        if (!current || set.weightKg > current.weightKg) {
          best.set(ex.exerciseId, {
            weightKg: set.weightKg,
            reps: set.actualReps,
            dayOffset: session.dayOffset,
          });
        }
      }
    }
  }
  return best;
}

// ── runnable check ───────────────────────────────────────────────────

/**
 * Asserts the properties the screens depend on. Run it with
 * `npm run seed:dev -- --check`, which seeds nothing.
 */
export function __selfcheck(): string {
  const days = trainingDays(HERO);
  if (days.includes(0)) throw new Error('today must be untrained, or Home has no suggestion');
  // The trailing run is what the streak is read from.
  for (let i = 1; i <= HERO.streakDays; i += 1) {
    if (!days.includes(i)) throw new Error(`streak day ${i} missing`);
  }
  if (days.includes(HERO.streakDays + 1)) throw new Error('the run must end in a gap');

  const sessions = buildSessions(HERO, 1);
  if (sessions.length !== days.length) throw new Error('one session per training day');
  if (sessions[0].dayOffset <= sessions[sessions.length - 1].dayOffset)
    throw new Error('sessions must be oldest-first');

  // Progression: the newest bench beats the oldest. Checked on the top set of
  // the lift itself rather than on volume, which rep noise can mask.
  const benchTop = (s: FixtureSession) =>
    s.exercises.find((e) => e.exerciseId === EX.bench.exerciseId)?.sets.filter((x) => !x.isWarmup)[0]
      ?.weightKg ?? 0;
  const withBench = sessions.filter((s) => benchTop(s) > 0);
  if (withBench.length < 4) throw new Error('not enough bench sessions to show a trend');
  if (benchTop(withBench[withBench.length - 1]) <= benchTop(withBench[0]))
    throw new Error('bench did not progress across the block');

  // Determinism: the whole point of the fixed seed.
  if (JSON.stringify(buildSessions(HERO, 1)) !== JSON.stringify(buildSessions(HERO, 1)))
    throw new Error('fixtures are not deterministic');

  for (const session of sessions) {
    if (!session.exercises.length) throw new Error('empty session');
    for (const ex of session.exercises) {
      let n = 0;
      for (const set of ex.sets) {
        n += 1;
        if (set.setNumber !== n) throw new Error(`${ex.name}: set numbers must be 1..n`);
        if (set.actualReps < 1) throw new Error(`${ex.name}: a set with no reps`);
        if (set.weightKg < 0) throw new Error(`${ex.name}: negative weight`);
      }
      if (!ex.sets.some((s) => !s.isWarmup)) throw new Error(`${ex.name}: warm-ups only`);
    }
  }

  const posted = sessions.filter((s) => s.privacy).length;
  if (posted < 5) throw new Error('too few posts for the feed to be worth testing');

  const prs = topLifts(sessions);
  if (prs.size < 8) throw new Error('expected a PR for most lifts');

  const everyone = [HERO, ADMIN, ...FRIENDS];
  if (new Set(everyone.map((p) => p.email)).size !== everyone.length)
    throw new Error('duplicate fixture email');
  if (new Set(everyone.map((p) => p.username)).size !== everyone.length)
    throw new Error('duplicate fixture username');
  const POSES = ['idle', 'cheer', 'flex', 'fire', 'sleep', 'sad'];
  for (const p of everyone) {
    if (!p.email.endsWith(DEV_DOMAIN)) throw new Error(`${p.email} is outside ${DEV_DOMAIN}`);
    if (!POSES.includes(p.avatarId)) throw new Error(`${p.email}: ${p.avatarId} is not a mascot pose`);
  }

  const routines = heroRoutines();
  if (routines.length !== TEMPLATES.length) throw new Error('a routine per day type');
  const plan = planFor(sessions[0]);
  if (!plan.exercises.length || !plan.focus.length) throw new Error('malformed plan blob');
  const shares = plan.focus.reduce((a, f) => a + f.share, 0);
  if (shares <= 0 || shares > 1.0001) throw new Error(`focus shares out of range: ${shares}`);

  const totalSets = sessions.reduce(
    (n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0),
    0,
  );
  return `${everyone.length} profiles, ${sessions.length} hero sessions, ${totalSets} hero sets, ${posted} posts, ${prs.size} lifts with a PR`;
}
