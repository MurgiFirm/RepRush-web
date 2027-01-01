/**
 * A made-up notification list built from real friends, requests, posts and quests, so every link
 * opens something that exists. Words are the ones in `contracts/social.md` part 6.
 */
import { perAccount } from './social';
import { workoutName } from '../workout-name';
import type { PersonCard } from '../api/people';
import type { NotificationItem, NotificationType } from '../api/notifications';
import type { Rank } from '../ranks';

export interface Ingredients {
  requests: PersonCard[];
  friends: (PersonCard & { rank: Rank })[];
  /** My posts, newest first. */
  mine: { sessionId: number; type: string | null }[];
  /** Friends' posts, newest first. */
  theirs: { sessionId: number; user: PersonCard; type: string | null; durationSec: number; sets: number }[];
  weekly: { done: number; of: number };
}

export const readState = perAccount(() => ({ seenAt: 0 }));

const HOUR = 3_600_000;

export function buildNotifications(x: Ingredients, now: number): NotificationItem[] {
  const out: NotificationItem[] = [];
  const add = (
    hoursAgo: number, type: NotificationType, title: string, href: string,
    more: Partial<Pick<NotificationItem, 'body' | 'person' | 'people' | 'rank'>> = {},
  ) => {
    out.push({
      id: `sample-${out.length + 1}`, type, title, href, at: new Date(now - hoursAgo * HOUR).toISOString(),
      body: null, person: null, people: more.person ? 1 : 0, rank: null, unread: false, ...more,
    });
  };
  const [first, second = first] = x.friends;
  const post = (i: number) => (x.mine.length ? x.mine[i % x.mine.length] : null);
  const their = (i: number) => (x.theirs.length ? x.theirs[i % x.theirs.length] : null);
  const comment = (hours: number, who: PersonCard, p: { sessionId: number; type: string | null }, body: string) =>
    add(hours, 'comment', `${who.name} commented on your ${workoutName(p.type, 'sentence')}`, `/friends/post/${p.sessionId}`, { person: who, body });
  const reacted = (hours: number, who: PersonCard, p: { sessionId: number; type: string | null }, people = 1) =>
    add(hours, 'reaction', `${who.name}${people > 1 ? ` and ${people - 1} others` : ''} reacted to your ${workoutName(p.type, 'sentence')}`,
      `/friends/post/${p.sessionId}`, { person: who, people });
  const trained = (hours: number, p: NonNullable<ReturnType<typeof their>>) =>
    add(hours, 'trained', `${p.user.name} finished ${p.type ? workoutName(p.type, 'sentence') : 'a workout'}`,
      `/friends/post/${p.sessionId}`, { person: p.user, body: `${Math.round(p.durationSec / 60)} min, ${p.sets} sets` });
  const accepted = (hours: number, who: PersonCard) =>
    add(hours, 'accepted', `${who.name} said yes`, who.username ? `/u/${who.username}` : '/friends?tab=list',
      { person: who, body: 'You’re friends now.' });

  x.requests.forEach((p, i) => add(1 + i / 10, 'request', `${p.name} wants to be friends`, '/friends/requests', { person: p }));
  if (first && post(0)) {
    comment(2, first, post(0)!, 'Save some plates for the rest of us.');
    reacted(3, second, post(0)!);
  }
  if (first) add(5, 'passed', `${first.name} passed you on back squat`, '/friends?tab=boards', { person: first, rank: first.rank, body: '117.5 kg × 3. Your move.' });
  add(8, 'streak', 'Your streak ends at midnight', '/workout', { body: 'Twenty minutes counts.' });
  add(12, 'slipping', 'Romanian deadlift is about to slip', '/ranks', { body: '26 days since your last set.' });
  if (x.weekly.done < x.weekly.of) add(16, 'quests', 'Weekly quests end tomorrow', '/profile/quests', { body: `${x.weekly.done} of ${x.weekly.of} done` });
  if (first) accepted(20, first);
  if (their(0)) trained(22, their(0)!);
  if (first) add(23, 'routine', `${first.name} sent you a routine`, '/friends/routine/1', { person: first, body: 'Leg day, 5 lifts' });
  // Older ones, spread over about 20 days, so there is a second page.
  for (let i = 0; i < 14 && first; i++) {
    const hours = 30 + i * 34;
    const who = x.friends[i % x.friends.length];
    const p = post(i + 1);
    if (i % 4 === 0 && p) reacted(hours, who, p, i === 0 ? 4 : 1);
    else if (i % 4 === 1 && their(i)) trained(hours, their(i)!);
    else if (i % 4 === 2 && p) comment(hours, who, p, 'Strong. Annoyingly strong.');
    else accepted(hours, who);
  }
  // Only the first three are unread, until seen.
  const { seenAt } = readState();
  return out.map((n, i) => ({ ...n, unread: i < 3 && Date.parse(n.at) > seenAt }));
}
