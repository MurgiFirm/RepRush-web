/**
 * The feed, a post, its comments and reactions. Contract: `contracts/social-screens.md`.
 *
 * Reacting is not here: it is `queueReaction` from `lib/offline`, and the server switches a reaction
 * OFF when it gets the same one twice, so a screen sends `null` to clear and never repeats one.
 * Load-bearing: the server sends everyone the finishing time; only the author and friends may see it.
 */
import { socialApi } from './social';
import { cachedMe, httpStatus, relations, type PersonCard } from './people';
import { sample } from '../sample';
import { isTagged, memory } from '../sample/social';
import { localDay } from '../history-stats';
import type { Rank } from '../ranks';
import type { MuscleId } from '../muscles';

export type Privacy = 'private' | 'friends' | 'discovery';
export type Post = {
  sessionId: number; user: PersonCard; rank: Rank; mine: boolean;
  completedAt: string | null; day: string;
  caption: string | null; privacy: Privacy;
  durationSec: number; volumeKg: number; sets: number; prs: number;
  muscles: { muscleId: MuscleId; share: number }[]; exercises: string[];
  reactions: { emoji: string; count: number }[]; myReaction: string | null; comments: number;
  tags: PersonCard[]; bodyweightKg: number | null;
};
export type PostComment = { id: number; text: string; createdAt: string; mine: boolean; user: PersonCard };
export type Reactor = { person: PersonCard; emoji: string };
export type ReactionRow = { person: PersonCard; emoji: string; at: string; sessionId: number; workout: string };

type ServerPost = Omit<Post, 'mine' | 'completedAt' | 'day' | 'tags' | 'bodyweightKg'> & { completedAt: string };
type ServerReaction = { emoji: string; at: string; sessionId: number; workoutType: string; user: PersonCard };

const blocked = (p: { id: number | null }) => p.id !== null && memory().blocked.has(p.id);
/** A post this person must not see any more, whatever the server says. */
const gone = (sessionId: number) => memory().removedPosts.has(sessionId) || memory().reportedPosts.has(sessionId);

async function shape(list: ServerPost[]): Promise<Post[]> {
  const me = cachedMe();
  const { friends } = await relations();
  const friendIds = new Set(friends.map((f) => f.id));
  return list
    .filter((p) => !gone(p.sessionId) && !blocked(p.user))
    .map((p) => {
      const mine = p.user.id === me?.id;
      const friend = friendIds.has(p.user.id as number);
      const edit = memory().edits.get(p.sessionId);
      const other = friends.find((f) => f.id !== p.user.id);
      const tags: PersonCard[] = friend && me && other && isTagged(p.sessionId)
        ? [me, { id: other.id, name: other.name, username: other.username, avatarId: other.avatarId, profileImage: other.profileImage }]
        : [];
      return {
        ...p,
        mine,
        completedAt: mine || friend ? p.completedAt : null,
        day: localDay(p.completedAt),
        caption: edit?.caption !== undefined ? edit.caption : p.caption,
        privacy: edit?.privacy ?? p.privacy,
        tags: memory().untagged.has(p.sessionId) ? tags.filter((t) => t.id !== me?.id) : tags,
        bodyweightKg: null,
      };
    });
}

/** `null` when the server says it is not there for me. */
async function orNull<T>(ask: Promise<{ data: T }>): Promise<T | null> {
  try {
    return (await ask).data;
  } catch (e) {
    if (httpStatus(e) === 403 || httpStatus(e) === 404) return null;
    throw e;
  }
}

async function one(sessionId: number): Promise<{ data: Post | null }> {
  if (gone(sessionId)) return { data: null };
  const found = await orNull<ServerPost>(socialApi.post(sessionId));
  return { data: found ? (await shape([found]))[0] ?? null : null };
}

export const postsApi = {
  // SAMPLE: GET /social/feed (tags, bodyweightKg)
  async feed(scope: 'friends' | 'discovery', before?: string): Promise<{ data: { posts: Post[]; nextCursor: string | null } }> {
    const { data } = await socialApi.feed(scope, before);
    const posts = (await shape(data.posts))
      .filter((p) => p.privacy === 'discovery' || (scope === 'friends' && p.privacy === 'friends'));
    return { data: { posts, nextCursor: data.nextCursor ?? null } };
  },

  // SAMPLE: GET /social/posts/:id (tags, bodyweightKg)
  one,

  /** Oldest first. */
  async comments(sessionId: number): Promise<{ data: PostComment[] | null }> {
    if (gone(sessionId)) return { data: null };
    const list = await orNull<PostComment[]>(socialApi.comments(sessionId));
    return { data: list?.filter((c) => !blocked(c.user) && !memory().reportedComments.has(c.id)) ?? null };
  },

  /** The server answers with the whole list; the newest of mine is the one just written. */
  async comment(sessionId: number, text: string): Promise<{ data: PostComment }> {
    const list: PostComment[] = (await socialApi.comment(sessionId, text)).data;
    return { data: list.filter((c) => c.mine).pop()! };
  },

  deleteComment: (id: number): Promise<{ data: { ok: boolean } }> => socialApi.deleteComment(id),

  // SAMPLE: GET /social/posts/:id/reactions (other people's posts; mine are real)
  async whoReacted(sessionId: number): Promise<{ data: { total: number; people: Reactor[] } | null }> {
    const post = (await one(sessionId)).data;
    if (!post) return { data: null };
    if (post.mine) {
      const received: ServerReaction[] = (await socialApi.myReactions()).data.received;
      const people = received
        .filter((r) => r.sessionId === sessionId && !blocked(r.user))
        .map((r) => ({ person: r.user, emoji: r.emoji }));
      return { data: { total: people.length, people } };
    }
    // Who is made up from my friends; the emojis and counts are the post's own.
    const me = cachedMe();
    const others = (await relations()).friends.filter((f) => f.id !== post.user.id);
    const left = post.reactions.flatMap((r) => Array<string>(r.count).fill(r.emoji));
    const total = left.length;
    const people: Reactor[] = [];
    if (me && post.myReaction) {
      left.splice(left.indexOf(post.myReaction), 1);
      people.push({ person: me, emoji: post.myReaction });
    }
    left.slice(0, others.length).forEach((emoji, i) => {
      const f = others[i];
      people.push({ person: { id: f.id, name: f.name, username: f.username, avatarId: f.avatarId, profileImage: f.profileImage }, emoji });
    });
    return sample({ total, people });
  },

  async myReactions(): Promise<{ data: { got: ReactionRow[]; gave: ReactionRow[] } }> {
    const { data } = await socialApi.myReactions();
    const rows = (list: ServerReaction[]) => list
      .filter((r) => !blocked(r.user) && !gone(r.sessionId))
      .map((r) => ({ person: r.user, emoji: r.emoji, at: r.at, sessionId: r.sessionId, workout: r.workoutType }));
    return { data: { got: rows(data.received), gave: rows(data.given) } };
  },

  // SAMPLE: PATCH /social/posts/:id
  async edit(sessionId: number, patch: { caption?: string; privacy?: Privacy; hideBodyweight?: boolean }): Promise<{ data: Post | null }> {
    if (!(await one(sessionId)).data?.mine) return { data: null };
    await sample(null);
    const caption = patch.caption === undefined ? undefined : patch.caption.trim().slice(0, 300) || null;
    memory().edits.set(sessionId, { ...memory().edits.get(sessionId), ...patch, ...(caption !== undefined && { caption }) } as never);
    return one(sessionId);
  },

  // SAMPLE: DELETE /social/posts/:id
  async remove(sessionId: number): Promise<{ data: { ok: true } | null }> {
    if (!(await one(sessionId)).data?.mine) return { data: null };
    const answer = await sample({ ok: true as const });
    memory().removedPosts.add(sessionId);
    return answer;
  },

  // SAMPLE: DELETE /social/posts/:id/tags/me
  async untagMe(sessionId: number) {
    const answer = await sample({ ok: true });
    memory().untagged.add(sessionId);
    return answer;
  },
};
