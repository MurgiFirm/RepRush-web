'use client';
/** Discovery in two columns: the muscles as the picture, who, and one line. */
import type { Post } from '@/lib/api/posts';
import { BodyFit } from '@/components/kit/body-map';
import { Avatar, Card } from '@/components/kit';
import { muscleFills, muscleWords, whose } from './post-card';

export default function DiscoverGrid({ posts }: { posts: Post[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {posts.map((post) => (
        <Card key={post.sessionId} flush href={`/friends/post/${post.sessionId}`} label={`${whose(post)}: ${post.caption ?? muscleWords(post.muscles)}`}>
          <span className="flex h-[164px] items-center justify-center bg-raise px-4">
            <span className="block w-full">
              <BodyFit side="front" height={124} fills={muscleFills(post.muscles)} label={muscleWords(post.muscles)} />
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-2 px-3 pb-3">
            <Avatar size={32} person={post.user} />
            <span className="flex min-w-0 flex-col">
              <span className="t-s truncate font-black">{whose(post)}</span>
              <span className="t-xs truncate text-mute">{post.caption ?? muscleWords(post.muscles)}</span>
            </span>
          </span>
        </Card>
      ))}
    </div>
  );
}
