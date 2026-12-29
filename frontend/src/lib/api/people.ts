/**
 * Friends, finding people, profiles, safety, invites, boards and shared routines.
 * Contract: `docs/v3/contracts/social-screens.md`. Imported by its own path.
 *
 * "Not there for you" is `data: null`, never an error: missing, private and blocked look the same.
 * Load-bearing: the server still sends a visitor more than they may see (Spark, minutes, volume,
 * join date), so `profile` builds a new object field by field and `sharedRoutine` drops weights and
 * notes. Never spread a server object into an answer about someone else.
 */
import { socialApi } from './social';
import { profileApi } from './profile';
import { ranksApi } from './ranks';
import { gameApi } from './gamification';
import { errorWords, sampleError } from './errors';
import type { Quest } from './rewards';
import { sample } from '../sample';
import {
  PRIVATE_USERNAME, REASONS, SENT_NOTE, SOMEONE, VERSUS, legDay, memory, mutualWith, trainedAt,
} from '../sample/social';
import { getToken } from '../token';
import type { Rank } from '../ranks';

export type PersonCard = { id: number | null; name: string; username: string | null; avatarId: string | null; profileImage: string | null };
export type Relation = 'self' | 'friend' | 'incoming' | 'outgoing' | 'stranger' | 'guest';
export type Trained = { state: 'now' | 'today' | 'yesterday' | 'days'; days: number };
export type FriendRow = PersonCard & { rank: Rank; since: string; trained: Trained | null; alerts: boolean };
export type RequestRow = PersonCard & { rank: Rank; since: string };
export type FoundRow = PersonCard & { status: 'none' | 'friends' | 'incoming' | 'outgoing'; mutual: number };
export type BoardLine = { position: number; user: PersonCard; value: number; rank?: Rank; predicted?: boolean; you: boolean };
export type Medal = { id: string; emblem: string; material: string };
export type PublicProfile = {
  viewer: Relation;
  locked: boolean;
  header: PersonCard & { bio: string | null; joinedAt: string | null; title: string | null; border: string | null; banner: string | null; medals: Medal[] };
  rank: Rank | null;
  place: { position: number; of: number } | null;
  level: number | null;
  workouts: number | null;
  bestStreak: number | null;
  streak: number | null;
  records: number | null;
  versus: { name: string; mineKg: number | null; theirsKg: number | null }[] | null;
  trained: Trained | null;
};
export type PrivacyChoices = { privateProfile: boolean; hideBodyweight: boolean; showTrainingNow: boolean; allowTags: boolean };
export type ReportReason = 'harassment' | 'hate' | 'sexual' | 'danger' | 'fake' | 'underage' | 'spam' | 'other';
export type ReportKind = 'person' | 'post' | 'comment';
export type SharedRoutine = {
  code: string | null;
  name: string;
  owner: PersonCard | null;
  note: string | null;
  routines: { name: string; exercises: { name: string; sets: number; reps: string }[] }[];
};
export type Invite = { code: string; link: string; claimedFrom: PersonCard | null; joined: PersonCard[]; quests: Quest[] };
type Status = { status: 'none' | 'pending' | 'accepted' };

export const MASKED: PersonCard = { id: null, name: 'Private lifter', username: null, avatarId: null, profileImage: null };

/** The cached signed-in user, or null when signed out. In a component use `useAuth()` instead. */
export function cachedMe(): (PersonCard & { id: number }) | null {
  if (!getToken()) return null;
  try {
    const u = JSON.parse(localStorage.getItem('reprush_user_v1') ?? 'null');
    if (!u?.id) return null;
    return { id: u.id, name: u.name, username: u.username ?? null, avatarId: u.avatarId ?? null, profileImage: u.profileImage ?? null };
  } catch {
    return null;
  }
}

/** The server's status code, or undefined when there was no answer. */
export const httpStatus = (e: unknown): number | undefined => (e as { response?: { status?: number } } | null)?.response?.status;

const SERVER_WORDS: Record<string, string> = {
  'That username is taken': 'Someone already has that name.',
  'Username must be 3–20 characters: a–z, 0–9 or _': '3 to 20 small letters, numbers or _.',
  'Name cannot be empty': 'You need a name. One letter will do.',
  'That code does not exist': 'Nobody has that code. Check the letters.',
  'That is your own code': 'That’s your own code. Nice try.',
  'You have already claimed a referral': 'You’ve already used a friend’s code.',
  'Not enough currency': 'Not enough Spark.',
  'You already own that': 'Already yours.',
  'Already claimed': 'Already yours.',
  'That is already your program': 'That’s your own routine.',
  'No pending request from that user': 'They took the request back.',
};

/** A failed write, in words. Server text is used only when it is in the table. */
export function sayNo(e: unknown, fallback: string): string {
  if (httpStatus(e) === undefined) return 'No signal. Try again when you’re back online.';
  return SERVER_WORDS[errorWords(e, '')] ?? fallback;
}

// ─── Relations: one shared friend list ───────────────────────────────────────

type ServerFriend = PersonCard & { id: number; rank: Rank; since: string };
export type Relations = { friends: ServerFriend[]; incoming: ServerFriend[]; outgoing: ServerFriend[] };
let shared: { key: string; at: number; done: boolean; answer: Promise<Relations> } | null = null;
const forget = () => { shared = null; };

/** The server's list, blocked people included. `fresh` skips the 60 s cache, but still joins a request in flight. */
function allRelations(fresh = false): Promise<Relations> {
  const key = getToken();
  if (!key) return Promise.resolve({ friends: [], incoming: [], outgoing: [] });
  if (shared?.key === key && (!shared.done || (!fresh && Date.now() - shared.at < 60_000))) return shared.answer;
  const entry = { key, at: Date.now(), done: false, answer: null as unknown as Promise<Relations> };
  entry.answer = socialApi.friends().then(
    (r) => { entry.done = true; return r.data as Relations; },
    (e) => { if (shared === entry) shared = null; throw e; },
  );
  shared = entry;
  return entry.answer;
}

const notBlocked = (p: { id: number | null }) => p.id === null || !memory().blocked.has(p.id);

/** My friends and requests without blocked people. One shared request, kept 60 s. */
export async function relations(): Promise<Relations> {
  const r = await allRelations();
  return { friends: r.friends.filter(notBlocked), incoming: r.incoming.filter(notBlocked), outgoing: r.outgoing.filter(notBlocked) };
}

async function relationTo(userId: number): Promise<Relation> {
  const me = cachedMe();
  if (!me) return 'guest';
  if (me.id === userId) return 'self';
  const r = await relations();
  const has = (list: ServerFriend[]) => list.some((p) => p.id === userId);
  return has(r.friends) ? 'friend' : has(r.incoming) ? 'incoming' : has(r.outgoing) ? 'outgoing' : 'stranger';
}

/** Cards seen so far, so blocking someone can list them by name. */
const seen = new Map<number, PersonCard>();
const card = (p: PersonCard): PersonCard => {
  const c = { id: p.id, name: p.name, username: p.username ?? null, avatarId: p.avatarId ?? null, profileImage: p.profileImage ?? null };
  if (c.id !== null) seen.set(c.id, c);
  return c;
};

async function versusFor(): Promise<NonNullable<PublicProfile['versus']>> {
  const mine: { name: string; bestWeightKg: number }[] = (await ranksApi.exercises()).data;
  return VERSUS.map(({ name, find, times }) => {
    const mineKg = mine.find((x) => x.name.toLowerCase().includes(find))?.bestWeightKg ?? null;
    return { name, mineKg, theirsKg: mineKg === null ? null : Math.round((mineKg * times) / 2.5) * 2.5 };
  });
}

export const peopleApi = {
  // SAMPLE: GET /social/friends (trained, alerts)
  async friends(): Promise<{ data: { friends: FriendRow[]; incoming: RequestRow[]; outgoing: RequestRow[] } }> {
    const r = await allRelations(true);
    const row = (p: ServerFriend): RequestRow => ({ ...card(p), rank: p.rank, since: p.since });
    return {
      data: {
        friends: r.friends
          // Before the filter, so blocking one friend does not change what the others are doing.
          .map((p, i): FriendRow => ({ ...row(p), trained: trainedAt(i), alerts: memory().alerts.get(p.id) ?? false }))
          .filter(notBlocked),
        incoming: r.incoming.filter(notBlocked).map(row),
        outgoing: r.outgoing.filter(notBlocked).map(row),
      },
    };
  },

  // SAMPLE: GET /social/search?q= (mutual)
  async search(q: string): Promise<{ data: FoundRow[] }> {
    const term = q.trim().replace(/^@+/, '');
    if (term.length < 2) return { data: [] };
    const found: (PersonCard & { id: number; status: FoundRow['status'] })[] = (await socialApi.search(term)).data;
    return { data: found.filter(notBlocked).map((p) => ({ ...card(p), status: p.status, mutual: mutualWith(p.id) })) };
  },

  add: (id: number): Promise<{ data: Status }> => socialApi.addFriend(id).finally(forget),
  accept: (id: number): Promise<{ data: Status }> => socialApi.accept(id).finally(forget),
  decline: (id: number): Promise<{ data: Status }> => socialApi.decline(id).finally(forget),
  remove: (id: number): Promise<{ data: Status }> => socialApi.removeFriend(id).finally(forget),

  // SAMPLE: PATCH /social/friends/:id
  async setAlerts(id: number, on: boolean) {
    const answer = await sample({ alerts: on });
    memory().alerts.set(id, on);
    return answer;
  },

  // SAMPLE: GET /profile/u/:username (locked, versus, trained)
  /** `as: 'stranger'` shows me my own profile the way a stranger gets it when it is open. */
  async profile(username: string, as?: 'stranger'): Promise<{ data: PublicProfile | null }> {
    let d;
    try {
      d = (await profileApi.publicProfile(username)).data;
    } catch (e) {
      if (httpStatus(e) === 404) return { data: null };
      throw e;
    }
    const h = d.header;
    if (memory().blocked.has(h.id)) return { data: null };
    const me = cachedMe();
    const viewer: Relation = as ? (me?.id === h.id ? 'self' : 'stranger') : await relationTo(h.id);
    const open = !as && (viewer === 'self' || viewer === 'friend');
    const isPrivate = h.username === PRIVATE_USERNAME || (me?.id === h.id && memory().privacy.privateProfile);
    const locked = !as && !open && isPrivate;
    const friend = viewer === 'friend';
    const place = d.standing?.position ? { position: d.standing.position, of: d.standing.of } : null;
    const trained = friend ? trainedAt((await allRelations()).friends.findIndex((p) => p.id === h.id)) : null;

    return {
      data: {
        viewer,
        locked,
        header: {
          ...card(h),
          profileImage: locked ? null : h.profileImage ?? null,
          bio: locked ? null : h.bio ?? null,
          joinedAt: open ? h.joinedAt : null,
          title: h.cosmetics?.title?.label ?? null,
          border: h.cosmetics?.border?.paint ?? null,
          banner: locked ? null : h.cosmetics?.banner?.paint ?? null,
          medals: locked ? [] : (h.medals as Medal[]).map((m) => ({ id: m.id, emblem: m.emblem, material: m.material })),
        },
        rank: locked ? null : d.bodyrank.rank,
        place: locked ? null : place,
        level: locked ? null : d.levels.level,
        workouts: locked ? null : d.workouts,
        bestStreak: locked ? null : d.streak.best,
        streak: open ? d.streak.current : null,
        records: open ? d.levels.records : null,
        versus: friend ? await versusFor() : null,
        trained,
      },
    };
  },

  // SAMPLE: GET /social/blocks
  blocks: (): Promise<{ data: PersonCard[] }> => sample(Array.from(memory().blocked.values())),

  // SAMPLE: POST /social/blocks/:id
  async block(id: number) {
    const answer = await sample({ blocked: true });
    memory().blocked.set(id, seen.get(id) ?? { id, name: 'Lifter', username: null, avatarId: null, profileImage: null });
    return answer;
  },

  // SAMPLE: DELETE /social/blocks/:id
  async unblock(id: number) {
    const answer = await sample({ blocked: false });
    memory().blocked.delete(id);
    return answer;
  },

  // SAMPLE: POST /social/reports
  /** Reporting a person also blocks them; reporting a post or comment hides that one thing from me. */
  async report({ kind, id, reason }: { kind: ReportKind; id: number; reason: ReportReason; note?: string }) {
    if (!REASONS.some((r) => r.id === reason && r.kinds.includes(kind))) throw sampleError('bad_reason', 'Pick a reason.');
    const answer = await sample({ ok: true, blocked: kind === 'person' });
    if (kind === 'person') await peopleApi.block(id);
    else (kind === 'post' ? memory().reportedPosts : memory().reportedComments).add(id);
    return answer;
  },

  // SAMPLE: GET /social/reports/reasons
  reasons: (kind: ReportKind) => sample(REASONS.filter((r) => r.kinds.includes(kind))),

  // SAMPLE: GET /profile/me (the four privacy preferences)
  privacy: (): Promise<{ data: PrivacyChoices }> => sample(memory().privacy),

  // SAMPLE: PATCH /profile (the four privacy preferences)
  async setPrivacy(name: keyof PrivacyChoices, on: boolean): Promise<{ data: PrivacyChoices }> {
    const answer = await sample({ ...memory().privacy, [name]: on });
    memory().privacy[name] = on;
    return answer;
  },

  async invite(): Promise<{ data: Invite }> {
    const [ref, game] = await Promise.all([socialApi.referral(), gameApi.me()]);
    return {
      data: {
        code: ref.data.code,
        link: ref.data.link,
        claimedFrom: ref.data.claimedFrom,
        joined: (ref.data.referred as PersonCard[]).filter(notBlocked),
        // Never the referral answer's quests: they show more Spark than is paid.
        quests: game.data.quests.referral,
      },
    };
  },

  // SAMPLE: POST /social/referral/claim (spark: the server pays nobody for a code)
  async useCode(code: string): Promise<{ data: { referrer: PersonCard; spark: number } }> {
    const r = await socialApi.claimReferral(code).finally(forget);
    return { data: { referrer: r.data.referrer, spark: 100 } };
  },

  // SAMPLE: GET /social/leaderboard?cursor= (pages, and masking blocked and private people)
  async board(scope: 'friends' | 'global', metric: string, cursor?: string) {
    const [answer, mine] = await Promise.all([socialApi.leaderboard(scope, metric), allRelations()]);
    const friends = new Set(mine.friends.map((f) => f.id));
    // A hidden person keeps their row, place and score: a gap would give the block away.
    const rows: BoardLine[] = (answer.data as BoardLine[]).map((r) => {
      const id = r.user.id as number;
      const hidden = memory().blocked.has(id) || (r.user.username === PRIVATE_USERNAME && !friends.has(id) && !r.you);
      return {
        position: r.position, value: r.value, rank: r.rank, predicted: r.predicted, you: r.you,
        user: hidden ? MASKED : card(r.user),
      };
    });
    const start = Number(cursor) || 0;
    return {
      data: {
        rows: rows.slice(start, start + 20),
        me: rows.find((r) => r.you) ?? null,
        total: rows.length,
        nextCursor: start + 20 < rows.length ? String(start + 20) : null,
      },
    };
  },

  // SAMPLE: GET /profile/shared/:code signed out (the server says 401)
  async sharedRoutine(code: string): Promise<{ data: SharedRoutine | null }> {
    if (!getToken()) return sample(legDay(SOMEONE, code, null));
    let d;
    try {
      d = (await profileApi.sharedFolder(encodeURIComponent(code))).data;
    } catch (e) {
      if (httpStatus(e) === 404) return { data: null };
      throw e;
    }
    const username = d.owner?.username ?? null;
    if (username && Array.from(memory().blocked.values()).some((p) => p.username === username)) return { data: null };
    const range = (reps: (number | null)[]) => {
      const n = reps.filter((r): r is number => r !== null);
      if (!n.length) return '';
      const lo = Math.min(...n), hi = Math.max(...n);
      return lo === hi ? String(lo) : `${lo} to ${hi}`;
    };
    return {
      data: {
        code: d.code,
        name: d.name,
        owner: d.owner ? { id: null, name: d.owner.name, username, avatarId: null, profileImage: null } : null,
        note: null,
        routines: d.routines.map((r: { name: string; exercises: { name: string; sets: { reps: number | null }[] }[] }) => ({
          name: r.name,
          exercises: r.exercises.map((x) => ({ name: x.name, sets: x.sets.length, reps: range(x.sets.map((s) => s.reps)) })),
        })),
      },
    };
  },

  async takeSharedRoutine(code: string): Promise<{ data: { ok: true } }> {
    await profileApi.claimSharedFolder(encodeURIComponent(code));
    return { data: { ok: true } };
  },

  // SAMPLE: GET /social/routines/:id
  async sentRoutine(id: number): Promise<{ data: SharedRoutine | null }> {
    const from = (await relations()).friends[0];
    const there = id === 1 && from && memory().sentRoutine !== 'refused';
    return sample(there ? legDay(card(from), null, SENT_NOTE) : null);
  },

  // SAMPLE: POST /social/routines/:id/take (nothing is added to my routines)
  async takeSentRoutine(id: number) {
    const answer = await sample({ ok: true });
    if (id === 1) memory().sentRoutine = 'taken';
    return answer;
  },

  // SAMPLE: DELETE /social/routines/:id
  async refuseSentRoutine(id: number) {
    const answer = await sample({ ok: true });
    if (id === 1) memory().sentRoutine = 'refused';
    return answer;
  },

};
