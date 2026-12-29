/**
 * The notification list. All sample until the server has one; shapes are in `contracts/social.md` part 6.
 */
import { socialApi } from './social';
import { gameApi } from './gamification';
import { workoutsApi } from './workouts';
import { relations, type PersonCard } from './people';
import { postsApi } from './posts';
import { sample } from '../sample';
import { perAccount, memory } from '../sample/social';
import { buildNotifications, readState, type Ingredients } from '../sample/notifications';
import type { Rank } from '../ranks';

export type NotificationType =
  | 'request' | 'accepted' | 'reaction' | 'comment' | 'tag' | 'routine' | 'trained'
  | 'passed' | 'streak' | 'slipping' | 'quests' | 'news';
export type NotificationItem = {
  id: string; type: NotificationType; at: string; title: string; body: string | null; href: string;
  person: PersonCard | null; people: number; rank: Rank | null; unread: boolean;
};

async function gather(): Promise<Ingredients> {
  const [r, feed, history, reactions, game] = await Promise.all([
    relations(), postsApi.feed('friends'), workoutsApi.getSessionHistory(), socialApi.myReactions(), gameApi.me(),
  ]);
  // The feed has no workout type; my history and the reactions I gave do.
  const types = new Map<number, string>();
  for (const x of history.data) types.set(x.id, x.workoutType);
  for (const x of reactions.data.given) types.set(x.sessionId, x.workoutType);
  const posts = feed.data.posts;
  const weekly: { done: boolean }[] = game.data.quests.weekly;
  return {
    requests: r.incoming,
    friends: r.friends,
    mine: posts.filter((p) => p.mine).map((p) => ({ sessionId: p.sessionId, type: types.get(p.sessionId) ?? null })),
    theirs: posts.filter((p) => !p.mine).map((p) => ({
      sessionId: p.sessionId, user: p.user, type: types.get(p.sessionId) ?? null, durationSec: p.durationSec, sets: p.sets,
    })),
    weekly: { done: weekly.filter((q) => q.done).length, of: weekly.length },
  };
}

/** Kept a minute, so the bell and the list do not each ask five things, and times hold still. */
const kept = perAccount(() => ({ at: 0, what: null as Promise<Ingredients> | null }));

async function items(): Promise<NotificationItem[]> {
  const k = kept();
  if (!k.what || Date.now() - k.at > 60_000) {
    k.at = Date.now();
    k.what = gather();
    k.what.catch(() => { k.what = null; });
  }
  const at = k.at;
  return buildNotifications(await k.what, at)
    .filter((n) => n.person?.id == null || !memory().blocked.has(n.person.id));
}

const unreadCount = async () => (await items()).filter((n) => n.unread).length;

export const notificationsApi = {
  // SAMPLE: GET /notifications?cursor=
  async list(cursor?: string): Promise<{ data: { items: NotificationItem[]; unread: number; nextCursor: string | null } }> {
    const all = await items();
    const start = Number(cursor) || 0;
    return sample({
      items: all.slice(start, start + 20),
      unread: all.filter((n) => n.unread).length,
      nextCursor: start + 20 < all.length ? String(start + 20) : null,
    });
  },

  // SAMPLE: GET /notifications/unread
  async unread(): Promise<{ data: { count: number } }> {
    return sample({ count: await unreadCount() });
  },

  // SAMPLE: POST /notifications/seen
  async seen(at: string): Promise<{ data: { count: number } }> {
    await sample(null);
    const state = readState();
    state.seenAt = Math.max(state.seenAt, Date.parse(at) || 0);
    return { data: { count: await unreadCount() } };
  },
};
