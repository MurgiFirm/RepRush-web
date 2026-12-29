/**
 * Level, Spark, quests and medals. Contract: `contracts/social-screens.md`.
 */
import { gameApi } from './gamification';
import { httpStatus } from './people';
import { queueClaim } from '../offline';

export type Quest = {
  id: string; key: string; label: string; metric: string;
  target: number; progress: number; done: boolean; claimed: boolean; xp: number; currency: number;
};
export type MedalFamily = {
  id: 'workouts' | 'volume' | 'level' | 'streak' | 'quests';
  label: string; emblem: string; unit: string; flavour: string;
  tiers: number[]; materials: string[];
  value: number; earned: number; next: number | null; progress: number;
};
export type Rewards = {
  level: { level: number; intoLevel: number; nextLevelXp: number; totalXp: number };
  currency: number;
  avatar: { avatarId: string | null; profileImage: string | null; border: string };
  streak: { current: number; best: number; freezes: number; freezesUsed: number };
  quests: { daily: Quest[]; weekly: Quest[]; referral: Quest[]; dailyEndsAt: string; weeklyEndsAt: string };
  medals: MedalFamily[];
  /** `<family>:<step>`, the first step is 0. Three at most. */
  equippedMedals: string[];
  levelRewards: { level: number; key: string; xp: number; currency: number; claimed: boolean }[];
  lifetime: Record<'workouts' | 'sets' | 'volume' | 'minutes' | 'records' | 'rankUps' | 'muscles' | 'streak', number>;
  sessionSpark: number;
  justAwarded: number;
};

export const rewardsApi = {
  me: (): Promise<{ data: Rewards }> => gameApi.me(),

  /** No answer at all: the claim is queued and paid once when the signal is back. A refusal rejects. */
  async claim(key: string): Promise<{ data: Rewards | { waiting: true } }> {
    try {
      return await gameApi.claim(key);
    } catch (e) {
      if (httpStatus(e) !== undefined) throw e;
      queueClaim(key);
      return { data: { waiting: true } };
    }
  },

  showMedals: (ids: string[]): Promise<{ data: Rewards }> => gameApi.equipMedals(ids.slice(0, 3)),
};
