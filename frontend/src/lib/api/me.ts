/**
 * My own profile: the overview, editing, photo and cards. Contract: `contracts/social-screens.md`.
 */
import { profileApi } from './profile';
import { usersApi } from './users';
import { sampleError } from './errors';
import { sample } from '../sample';
import { EARNED_TITLES, shop } from '../sample/store';
import type { Medal } from './people';
import type { Rank } from '../ranks';
import type { MuscleId } from '../muscles';

export type Cosmetic = { id: string; kind: string; label: string; price: number; paint: string; free?: boolean };
export type Overview = {
  header: {
    id: number; name: string; username: string | null; bio: string | null; avatarId: string | null;
    profileImage: string | null; joinedAt: string; currency: number;
    cosmetics: { title: Cosmetic; border: Cosmetic; banner: Cosmetic };
    medals: (Medal & { label: string })[];
  };
  preferences: Record<string, string | boolean>;
  layout: string[];
  memories: { date: string; muscles: MuscleId[]; title: string | null; sets: number }[];
  last7: Partial<Record<MuscleId, number>>;
  totals: { window: number; duration: number; volume: number; reps: number; series: { date: string; duration: number; volume: number; reps: number }[] };
  streaks: { current: number; best: number; days: { date: string; trained: boolean }[] };
  levels: { level: number; intoLevel: number; nextLevelXp: number; totalXp: number; records: number; workouts: number };
  ranks: { bodyrank: { rank: Rank; predicted: boolean }; best: Rank; standing: { position: number | null; of: number } };
  activity: { week: string; workouts: number }[];
  counts: { routines: number; exercises: number; reactions: number };
};
export type ProfileCard = { id: 'streak' | 'level' | 'last7' | 'medals' | 'totals' | 'routines'; on: boolean };
export type ProfilePatch = {
  name?: string; username?: string; bio?: string; avatarId?: string; profileImage?: null;
  borderId?: string; titleId?: string; bannerId?: string;
};

/** A sample title or lifter being worn, laid over what the server says. */
function dressed(o: Overview): Overview {
  const { worn } = shop();
  const title = EARNED_TITLES.find((t) => t.id === worn.title);
  if (!title && !worn.lifter) return o;
  return {
    ...o,
    header: {
      ...o.header,
      avatarId: worn.lifter ?? o.header.avatarId,
      cosmetics: title
        ? { ...o.header.cosmetics, title: { id: title.id, kind: 'title', label: title.name, price: 0, paint: 'currentColor' } }
        : o.header.cosmetics,
    },
  };
}

export const meApi = {
  async overview(): Promise<{ data: Overview }> {
    return { data: dressed((await profileApi.me()).data) };
  },

  /** Picking a lifter also removes the photo; the server does that. */
  async save(patch: ProfilePatch): Promise<{ data: Overview }> {
    const { data } = await profileApi.update(patch);
    const { worn } = shop();
    if (patch.titleId) delete worn.title;
    if (patch.avatarId) delete worn.lifter;
    return { data: dressed(data) };
  },

  async photo(dataUrl: string): Promise<{ data: { ok: true } }> {
    const { data } = await usersApi.uploadImage(dataUrl);
    // The endpoint refuses with a 201 and an `error` field.
    if (data?.error) throw sampleError('no_image', data.error);
    return { data: { ok: true } };
  },

  // SAMPLE: GET /profile/me (layout: the server can't hide a card and has no medals card)
  cards: (): Promise<{ data: ProfileCard[] }> => sample(shop().cards),

  // SAMPLE: PATCH /profile { layout }
  async saveCards(list: ProfileCard[]): Promise<{ data: ProfileCard[] }> {
    const answer = await sample(list);
    shop().cards = list.map(({ id, on }) => ({ id, on }));
    return answer;
  },
};
