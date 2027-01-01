/**
 * Stand-in data and memory for people and posts: blocks, reports, edits, privacy.
 *
 * Everything here is forgotten on reload and on a change of account. None of it protects
 * anyone: a block or a report that lives in this module is only a picture of one.
 */
import { getToken } from '../token';
import type { PersonCard, Trained, SharedRoutine, PrivacyChoices, ReportReason } from '../api/people';

/** A value made once per signed-in account, so one person's sample blocks never show for the next. */
export function perAccount<T>(make: () => T): () => T {
  let key: string | null = null;
  let value: T;
  return () => {
    const now = getToken() ?? '';
    if (now !== key) { key = now; value = make(); }
    return value;
  };
}

export const memory = perAccount(() => ({
  blocked: new Map<number, PersonCard>(),
  reportedPosts: new Set<number>(),
  reportedComments: new Set<number>(),
  removedPosts: new Set<number>(),
  untagged: new Set<number>(),
  edits: new Map<number, { caption?: string | null; privacy?: 'private' | 'friends' | 'discovery'; hideBodyweight?: boolean }>(),
  alerts: new Map<number, boolean>(),
  privacy: { privateProfile: false, hideBodyweight: true, showTrainingNow: true, allowTags: true } as PrivacyChoices,
  sentRoutine: 'new' as 'new' | 'taken' | 'refused',
}));

/** The one seeded person who keeps their profile to friends. */
export const PRIVATE_USERNAME = 'sakibk';

const TRAINED: Trained[] = [
  { state: 'now', days: 0 }, { state: 'today', days: 0 }, { state: 'yesterday', days: 1 },
  { state: 'days', days: 3 }, { state: 'days', days: 9 },
];
/** By place in my friend list: the first is training now, the sixth and later say nothing. */
export const trainedAt = (friendIndex: number): Trained | null => TRAINED[friendIndex] ?? null;

export const mutualWith = (userId: number) => userId % 3;

/** Theirs is mine times this, so each row of "You against them" has a different winner. */
export const VERSUS = [
  { name: 'Back squat', find: 'squat', times: 1.07 },
  { name: 'Bench press', find: 'bench press', times: 0.7 },
  { name: 'Deadlift', find: 'deadlift', times: 1.02 },
];

export const REASONS: { id: ReportReason; label: string; kinds: ('person' | 'post' | 'comment')[] }[] = [
  { id: 'harassment', label: 'Bullying or threats', kinds: ['person', 'post', 'comment'] },
  { id: 'hate', label: 'Hate', kinds: ['person', 'post', 'comment'] },
  { id: 'sexual', label: 'Sexual content', kinds: ['person', 'post', 'comment'] },
  { id: 'danger', label: 'Dangerous advice', kinds: ['post', 'comment'] },
  { id: 'fake', label: 'Pretending to be someone', kinds: ['person'] },
  { id: 'underage', label: 'Under 13', kinds: ['person'] },
  { id: 'spam', label: 'Spam', kinds: ['person', 'post', 'comment'] },
  { id: 'other', label: 'Something else', kinds: ['person', 'post', 'comment'] },
];

const LEG_DAY = [
  { name: 'Back squat', sets: 5, reps: '5' },
  { name: 'Hack squat', sets: 3, reps: '10' },
  { name: 'Romanian deadlift', sets: 4, reps: '8' },
  { name: 'Walking lunge', sets: 3, reps: '12' },
  { name: 'Calf raise', sets: 4, reps: '15' },
];

/** Stands in for the sender on a signed-out link, where there is no friend list to take one from. */
export const SOMEONE: PersonCard = { id: null, name: 'Maya Rahman', username: 'mayalifts', avatarId: 'cheer', profileImage: null };

export const legDay = (owner: PersonCard | null, code: string | null, note: string | null): SharedRoutine => ({
  code, name: 'Leg day', owner, note, routines: [{ name: 'Leg day', exercises: LEG_DAY }],
});

export const SENT_NOTE = 'Try my leg day. Clear your diary for tomorrow.';

/** About one friend's post in five is tagged, so tags and "Remove my tag" can be seen. */
export const isTagged = (sessionId: number) => sessionId % 5 === 0;
