/**
 * The Home tab.
 */
import api from './client';
import { sample } from '../sample';
import { perAccount } from '../sample/per-account';
import { gameApi } from './gamification';
import { ranksApi } from './ranks';
import { socialApi } from './social';
import { workoutsApi } from './workouts';

/** What `GET /home/summary` answers. Mirrors `backend/src/home/home.service.ts`. */
export interface HomeSummary {
  user: { name: string; avatarId: string | null; streak: number; bestStreak: number };
  today: {
    state: 'resume' | 'start';
    /** Set when the suggestion is a day of the user's own program. */
    routineId: number | null;
    source: 'routine' | 'generated';
    sessionId: number | null;
    title: string;
    subtitle: string;
    focus: { muscleId: string; label: string; share: number }[];
  };
  recovery: {
    readiness: number;
    status: 'ready' | 'recovering' | 'rest';
    headline: string;
    fresh: string[];
    fatigue: Record<string, number>;
  };
  /** The old kind of goal; the new Home reads `goalsApi.active()` instead. */
  goal: unknown;
  last14: {
    workouts: number;
    volumeKg: number;
    volumeTrendPct: number | null;
    trendLabel: string;
    sparkline: number[];
    durationMin: number;
    records: number;
    calories: number;
    bodyweight: { kg: number; trendKg: number | null; loggedOn: string } | null;
  };
}

export type StarterTask = { id: string; label: string; done: boolean };
export type StarterQuest = { tasks: StarterTask[]; done: number; spark: number; xp: number; title: string };
export type Starter = {
  welcome: StarterQuest | null;
  week: (StarterQuest & { endsAt: string }) | null;
  lastWorkoutId: number | null;
};

const REWARD = {
  welcome: { spark: 150, xp: 100, title: 'Fresh Meat' },
  week: { spark: 300, xp: 250, title: 'Still Here' },
};
// ponytail: collected quests are forgotten on reload; the server will own it.
const collected = perAccount(() => new Set<keyof typeof REWARD>());

function quest(which: keyof typeof REWARD, tasks: [string, string, boolean][]): StarterQuest | null {
  if (collected().has(which)) return null;
  const list = tasks.map(([id, label, done]) => ({ id, label, done }));
  return { tasks: list, done: list.filter((t) => t.done).length, ...REWARD[which] };
}

/** Asks the four real endpoints side by side and works the two starter quests out of them. */
async function starter(user: { createdAt?: string }): Promise<{ data: Starter }> {
  const [game, ranks, friends, sessions] = await Promise.all([
    gameApi.me(),
    ranksApi.me(),
    socialApi.friends().then((r) => r.data.friends.length as number, () => 0),
    workoutsApi.getSessions(),
  ]);
  const { lifetime, streak, avatar } = game.data;
  const ends = Date.parse(user.createdAt ?? '') + 7 * 86_400_000; // seven days of 24 hours, an instant and not a day
  const week = ends > Date.now()
    ? quest('week', [
        ['friend', 'Add a friend', friends > 0],
        ['second', 'Finish a second workout', lifetime.workouts >= 2],
        ['ranks', 'Earn 10 ranks', ranks.data.bodyrank.placements.done >= 10],
        ['share', 'Share a workout', false], // nothing records a share yet
        ['streak', 'Reach a 3-day streak', streak.best >= 3],
      ])
    : null;
  const finished = (sessions.data as { id: number; completedAt?: string | null }[])
    .filter((s) => s.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!));

  return sample({
    welcome: quest('welcome', [
      ['join', 'Join RepRush', true],
      ['reminders', 'Turn on reminders', typeof Notification !== 'undefined' && Notification.permission === 'granted'],
      ['lifter', 'Pick your lifter', !!(avatar.avatarId || avatar.profileImage)],
      ['workout', 'Finish a workout', lifetime.workouts >= 1],
    ]),
    week: week && { ...week, endsAt: new Date(ends).toISOString() },
    lastWorkoutId: finished[0]?.id ?? null,
  });
}

// ─── Home ─────────────────────────────────────────────────────────────────────
export const homeApi = {
  /** Everything the Home tab renders, in one call. */
  summary: () => api.get('/home/summary'),
  // SAMPLE: GET /gamification/starter
  starter,
  // SAMPLE: POST /gamification/starter/:which/collect
  collectStarter: async (which: keyof typeof REWARD) => {
    const res = await sample({ ...REWARD[which] });
    collected().add(which);
    return res;
  },
};
