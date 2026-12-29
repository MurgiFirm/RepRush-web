'use client';
/**
 * A shared workout as a card: who, what they said, three numbers, the muscles,
 * and the reaction row. No photos (decision 7): the body map is the picture.
 *
 * Load-bearing: the reaction chips sit beside the link to the post, never
 * inside it, or a tap on a chip would also open the post.
 */
import type { ReactNode } from 'react';
import type { Post } from '@/lib/api/posts';
import { MUSCLE_BY_ID } from '@/lib/muscles';
import { BodyFit } from '@/components/kit/body-map';
import { Pressable } from '@/components/kit/controls/pressable';
import { usePress } from '@/components/kit/controls/press';
import { Avatar, Card, RankPlate, ago, day, mins, useFormat, useGo } from '@/components/kit';
import { ReactionRow } from './reactions';

/** A muscle with a fifth of the work or more is what the session was about. */
const MAIN = 0.2;

export function muscleWords(muscles: Post['muscles']): string {
  const names = muscles.slice(0, 2).map((m, i) => {
    const label = MUSCLE_BY_ID[m.muscleId]?.label ?? m.muscleId;
    return i ? label.toLowerCase() : label;
  });
  return names.join(' and ') || 'Workout';
}

export function muscleFills(muscles: Post['muscles']) {
  return Object.fromEntries(muscles.map((m) => [m.muscleId, m.share >= MAIN ? 'main' : 'helper'] as const));
}

export const whose = (post: Post) => (post.mine ? 'You' : post.user.name);

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="t-d3 whitespace-nowrap">{value}</span>
      <span className="t-s text-mute">{label}</span>
    </div>
  );
}

function Body({ post }: { post: Post }) {
  const format = useFormat();
  const trained = post.muscles.map((m) => MUSCLE_BY_ID[m.muscleId]?.label.toLowerCase()).filter(Boolean);
  return (
    <span className="flex min-w-0 flex-col gap-3">
      <span className="flex items-center gap-3">
        <Avatar size={48} person={post.user} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-black">{whose(post)}</span>
          <span className="t-s text-mute">{post.completedAt ? ago(post.completedAt) : day(post.day)}</span>
        </span>
        <RankPlate rank={post.rank} size={42} />
      </span>
      {post.caption && <span className="whitespace-pre-line [overflow-wrap:anywhere]">{post.caption}</span>}
      {post.tags.length > 0 && (
        <span className="t-s text-mute">With {post.tags.map((t) => t.name).join(' and ')}</span>
      )}
      <span className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-wrap gap-x-4 gap-y-2">
          <Stat value={mins(post.durationSec)} label="Time" />
          <Stat value={format.volume(post.volumeKg)} label="Volume" />
          {post.prs > 0
            ? <Stat value={post.prs} label={post.prs === 1 ? 'Record' : 'Records'} />
            : <Stat value={post.sets} label="Sets" />}
        </span>
        {post.muscles.length > 0 && (
          <span className="w-16 shrink-0">
            <BodyFit side="front" height={124} fills={muscleFills(post.muscles)} label={`Muscles worked: ${trained.join(', ')}`} />
          </span>
        )}
      </span>
    </span>
  );
}

export function PostCard({
  post, onChange, open = true, onComment,
}: {
  post: Post;
  onChange: (next: Post) => void;
  /** `false` on the post's own page: there is nowhere further to go. */
  open?: boolean;
  onComment?: () => void;
}) {
  const go = useGo();
  const href = `/friends/post/${post.sessionId}`;
  const press = usePress({ href });
  return (
    <Card>
      {open ? (
        <Pressable run={press.run} href={href} className="block rounded-small text-left" aria-label={`${whose(post)}: open this workout`}>
          <Body post={post} />
        </Pressable>
      ) : (
        <Body post={post} />
      )}
      <ReactionRow post={post} onChange={onChange} onComment={onComment ?? (() => go(`${href}#say`))} />
    </Card>
  );
}
