/**
 * The store and what I wear. Contract: `contracts/social-screens.md`.
 *
 * Titles, borders and banners are real; themes, lifters and earned titles are sample. A sample buy
 * comes off the Spark shown here only, so the top bar keeps the server's number.
 */
import { profileApi } from './profile';
import { gameApi } from './gamification';
import { sampleError } from './errors';
import { sample } from '../sample';
import { EARNED_TITLES, LIFTERS, OLD_LIFTERS, THEMES, shop } from '../sample/store';

export type ItemKind = 'theme' | 'lifter' | 'border' | 'title' | 'banner';
export type WornKind = Exclude<ItemKind, 'theme'>;
export type StoreItem = {
  id: string; kind: ItemKind; name: string; price: number; owned: boolean; free: boolean;
  /** CSS colour or gradient for borders, banners and bought titles. */
  paint: string | null;
  /** Level needed before it can be bought. */
  level?: number;
  /** Set on titles that are earned, not bought: how. */
  unlock?: string;
};
export type Store = {
  spark: number; level: number;
  wearing: { title: string; border: string; banner: string; lifter: string };
  items: StoreItem[];
};
type ServerItem = { id: string; kind: string; label: string; price: number; paint: string; free?: boolean; owned: boolean };

const sampleItem = (id: string) => [...THEMES, ...LIFTERS, ...EARNED_TITLES].find((i) => i.id === id);

// SAMPLE: GET /profile/store (themes, lifters, earned titles)
async function all(): Promise<{ data: Store }> {
  const [store, game] = await Promise.all([profileApi.store(), gameApi.me()]);
  const { bought, worn } = shop();
  const stored: string = game.data.avatar.avatarId ?? '';
  const lifter = worn.lifter ?? (LIFTERS.some((l) => l.id === stored) ? stored : OLD_LIFTERS[stored] ?? 'dev');
  const real: StoreItem[] = (store.data.items as ServerItem[])
    .filter((i) => i.kind !== 'theme') // the old themes are gone
    .map((i) => ({ id: i.id, kind: i.kind as ItemKind, name: i.label, price: i.price, owned: i.owned, free: !!i.free, paint: i.paint }));
  const made = [...THEMES, ...LIFTERS, ...EARNED_TITLES].map((i) => ({
    ...i, owned: i.owned || bought.has(i.id) || (i.kind === 'lifter' && i.id === lifter),
  }));
  const spent = Array.from(bought.values()).reduce((a, b) => a + b, 0);
  return {
    data: {
      spark: Math.max(0, store.data.currency - spent),
      level: game.data.level.level,
      wearing: { ...store.data.equipped, ...worn, lifter },
      items: [...made, ...real],
    },
  };
}

export const storeApi = {
  all,

  // SAMPLE: POST /profile/store/buy (themes and lifters)
  async buy(id: string): Promise<{ data: Store }> {
    const { data } = await all();
    const item = data.items.find((i) => i.id === id);
    if (!item) throw sampleError('unknown_item', 'Unknown cosmetic');
    if (item.owned) throw sampleError('owned', 'You already own that');
    if (item.unlock) throw sampleError('earned_only', 'You earn this one');
    if (item.level && data.level < item.level) throw sampleError('level', `Reach level ${item.level} first`);
    if (data.spark < item.price) throw sampleError('poor', 'Not enough currency');
    if (sampleItem(id)) {
      await sample(null);
      // A second tap that got this far too pays nothing more: the map holds one price per item.
      shop().bought.set(id, item.price);
    } else {
      await profileApi.buy(id);
    }
    return all();
  },

  // SAMPLE: PATCH /profile (earned titles; the rest is real)
  /** A theme is not worn here: the screen calls `setThemeId`. */
  async wear(kind: WornKind, id: string): Promise<{ data: { ok: true } }> {
    const item = (await all()).data.items.find((i) => i.id === id && i.kind === kind);
    if (!item?.owned) throw sampleError('not_owned', 'You do not own that yet');
    if (item.unlock) {
      await sample(null);
      shop().worn[kind] = id;
    } else {
      await profileApi.update({ [kind === 'lifter' ? 'avatarId' : `${kind}Id`]: id });
      delete shop().worn[kind];
    }
    return { data: { ok: true } };
  },
};
