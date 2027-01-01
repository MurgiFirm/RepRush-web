'use client';
/**
 * The five reactions: the row under a post, picking another, and who reacted.
 *
 * Load-bearing: the server switches a reaction OFF when it gets the same one
 * twice, so a tap works out the next value here and sends `null` to clear.
 */
import { useState, type ReactNode } from 'react';
import { queueReaction } from '@/lib/offline';
import { postsApi, type Post } from '@/lib/api/posts';
import {
  Avatar, Card, Chip, ChipRow, Flame, Glyph, Icon, Loaded, OptionList, PersonRow, Sheet, useLoad,
} from '@/components/kit';

export const REACTIONS = [
  { emoji: '🔥', name: 'Fire' },
  { emoji: '💪', name: 'Strong' },
  { emoji: '👏', name: 'Respect' },
  { emoji: '😤', name: 'Grit' },
  { emoji: '🐐', name: 'GOAT' },
];
const ALWAYS = 2;

export function ReactionMark({ emoji, size = 18 }: { emoji: string; size?: number }) {
  if (emoji === '🔥') return <Flame size={size} />;
  if (emoji === '💪') return <Glyph name="biceps" size={size} />;
  return <span aria-hidden style={{ fontSize: size * 0.85, lineHeight: 1 }}>{emoji}</span>;
}

/** The post after my reaction becomes `next`. */
export function reacted(post: Post, next: string | null): Post {
  if (next === post.myReaction) return post;
  const counts = new Map(post.reactions.map((r) => [r.emoji, r.count]));
  if (post.myReaction) counts.set(post.myReaction, (counts.get(post.myReaction) ?? 1) - 1);
  if (next) counts.set(next, (counts.get(next) ?? 0) + 1);
  return {
    ...post,
    myReaction: next,
    reactions: Array.from(counts, ([emoji, count]) => ({ emoji, count })).filter((r) => r.count > 0),
  };
}

/** Tap mine and it goes; tap another and it swaps. Shows at once, sends when it can. */
export function react(post: Post, emoji: string, change: (next: Post) => void) {
  const next = post.myReaction === emoji ? null : emoji;
  change(reacted(post, next));
  queueReaction(post.sessionId, next);
}

function Count({ shown, spoken }: { shown: ReactNode; spoken: string }) {
  return (
    <>
      <span aria-hidden className="flex items-center gap-1.5">{shown}</span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}

export function ReactionRow({
  post, onChange, onComment,
}: {
  post: Post;
  onChange: (next: Post) => void;
  onComment: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const count = (emoji: string) => post.reactions.find((r) => r.emoji === emoji)?.count ?? 0;
  const shown = REACTIONS.filter((r, i) => i < ALWAYS || count(r.emoji) > 0);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map(({ emoji, name }) => {
        const n = count(emoji);
        const mine = post.myReaction === emoji;
        return (
          <Chip key={emoji} on={mine} onPress={() => react(post, emoji, onChange)}>
            <Count
              shown={<><ReactionMark emoji={emoji} />{n > 0 && n}</>}
              spoken={`${name}, ${n}${mine ? ', yours' : ''}`}
            />
          </Chip>
        );
      })}
      <Chip onPress={onComment}>
        <Count shown={<><Icon name="msg" size={18} />{post.comments > 0 && post.comments}</>} spoken={`Comments, ${post.comments}`} />
      </Chip>
      <Chip onPress={() => setPicking(true)}>
        <Count shown={<Icon name="plus" size={18} />} spoken="Another reaction" />
      </Chip>
      <Sheet open={picking} onClose={() => setPicking(false)} title="React">
        <OptionList
          label="Reaction"
          value={post.myReaction}
          onChange={(emoji) => {
            react(post, emoji as string, onChange);
            setPicking(false);
          }}
          options={REACTIONS.map((r) => ({ value: r.emoji, title: r.name, art: <ReactionMark emoji={r.emoji} size={28} /> }))}
        />
      </Sheet>
    </div>
  );
}

export function WhoReacted({ sessionId, open, onClose }: { sessionId: number; open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Reactions">
      {open && <Reactors sessionId={sessionId} />}
    </Sheet>
  );
}

function Reactors({ sessionId }: { sessionId: number }) {
  const who = useLoad(`social/post/${sessionId}/reactions`, () => postsApi.whoReacted(sessionId));
  const [only, setOnly] = useState('all');
  return (
    <Loaded from={who} what="who reacted" bones={<Card><span className="h-24" /></Card>}>
      {(data) => {
        const people = data?.people ?? [];
        if (!people.length) return <p className="text-mute">Nobody yet.</p>;
        const kinds = REACTIONS
          .map((r) => ({ ...r, n: people.filter((p) => p.emoji === r.emoji).length }))
          .filter((r) => r.n > 0);
        return (
          <>
            <ChipRow
              label="Which reaction"
              value={only}
              onChange={setOnly}
              items={[{ value: 'all', label: `All ${people.length}` }, ...kinds.map((k) => ({ value: k.emoji, label: `${k.name} ${k.n}` }))]}
            />
            <Card>
              {people.filter((p) => only === 'all' || p.emoji === only).map((p, i) => (
                <PersonRow
                  key={`${p.person.id}-${i}`}
                  person={p.person}
                  end={<ReactionMark emoji={p.emoji} size={22} />}
                />
              ))}
            </Card>
          </>
        );
      }}
    </Loaded>
  );
}
