/**
 * The part of the store the server can't sell yet: the five new themes, the lifters and the titles
 * that are earned, plus the profile's cards. Forgotten on reload.
 */
import { perAccount } from './social';
import type { StoreItem, WornKind } from '../api/store';
import type { ProfileCard } from '../api/me';

const theme = (id: string, name: string, price: number, level?: number): StoreItem =>
  ({ id: `theme.${id}`, kind: 'theme', name, price, owned: price === 0, free: price === 0, paint: null, level });
export const THEMES: StoreItem[] = [
  theme('ink', 'Ink', 0), theme('chalk', 'Chalk', 0), theme('iron', 'Iron', 300), theme('ember', 'Ember', 300),
  theme('pool', 'Pool', 450), theme('matcha', 'Matcha', 450), theme('night-gym', 'Night Gym', 600, 13),
];

/** A lifter's id is the value `users.avatarId` takes. */
export const LIFTERS: StoreItem[] = ['dev', 'nia', 'leo', 'mara', 'omar', 'yuki'].map((id, i) => ({
  id, kind: 'lifter', name: id[0].toUpperCase() + id.slice(1),
  price: i < 3 ? 0 : 400, owned: i < 3, free: i < 3, paint: null,
}));

/** `avatarId` still holds the old mascot names on real accounts. ponytail: copy of the kit's `lifterOf`; use that once P1-A4 is merged. */
export const OLD_LIFTERS: Record<string, string> = { idle: 'dev', cheer: 'nia', flex: 'omar', fire: 'leo', sleep: 'yuki', sad: 'mara' };

const title = (id: string, name: string, owned: boolean, unlock: string): StoreItem =>
  ({ id: `title.${id}`, kind: 'title', name, price: 0, owned, free: false, paint: null, unlock });
export const EARNED_TITLES: StoreItem[] = [
  title('fresh-meat', 'Fresh Meat', true, 'Finish the welcome quest'),
  title('still-here', 'Still Here', true, 'Survive your first week'),
  title('leg-day', 'Leg Day Enjoyer', false, 'Train legs 20 times'),
  title('iron-regular', 'Iron Regular', false, 'Reach a 30-day streak'),
];

const CARDS: ProfileCard['id'][] = ['streak', 'level', 'last7', 'medals', 'totals', 'routines'];

export const shop = perAccount(() => ({
  /** Sample purchases: id to price paid. */
  bought: new Map<string, number>(),
  /** Sample items being worn, which the server can't be told about. */
  worn: {} as Partial<Record<WornKind, string>>,
  cards: CARDS.map((id) => ({ id, on: true })) as ProfileCard[],
}));
