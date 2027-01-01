'use client';
/**
 * One shared workout: the card, the lifts, the comments (`post`).
 *
 * Load-bearing: "not there" and "not for you" look the same, so a private post
 * cannot be told from one that never existed.
 */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { postsApi, type Post } from '@/lib/api/posts';
import { CommentList, Composer, useComments, useComposer } from '@/components/social/comments';
import { PostCard, whose } from '@/components/social/post-card';
import PostMenus, { type Menu } from '@/components/social/post-menus';
import { WhoReacted } from '@/components/social/reactions';
import { ReportSheet, askBlock, type Target } from '@/components/social/safety';
import {
  BackBar, Bone, Button, EmptyState, IconButton, Loaded, Screen, useGo, useLoad,
} from '@/components/kit';

export default function PostPage() {
  const id = Number(useParams<{ id: string }>().id);
  return <PostScreen key={id} id={id} />;
}

function PostScreen({ id }: { id: number }) {
  const real = Number.isSafeInteger(id) && id > 0;
  const go = useGo();
  const post = useLoad(`social/post/${id}`, async () => (real ? postsApi.one(id) : { data: null }));
  const comments = useLoad(`social/post/${id}/comments`, async () => (real ? postsApi.comments(id) : { data: null }));
  const [shown, setShown] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [who, setWho] = useState(false);
  const [report, setReport] = useState<Target | null>(null);

  useEffect(() => {
    if (post.data !== undefined && !post.stale) setShown(post.data);
  }, [post.data, post.stale]);
  const current = shown ?? post.data ?? null;

  // Told apart from "never there": it was on screen a moment ago.
  const seen = useRef(false);
  if (current) seen.current = true;

  const list = useComments(id, comments.data, (n) => setShown((p) => (p ? { ...p, comments: n } : p)));
  const composer = useComposer(id, list.add);

  // The comment chip elsewhere lands here with the field ready.
  const ready = !!current;
  useEffect(() => {
    if (ready && window.location.hash === '#say') document.querySelector<HTMLInputElement>('#say-row input')?.focus();
  }, [ready]);

  const gone = post.data === null;
  // The first name: the bar has room for one word and two buttons.
  const title = !current ? 'Workout' : current.mine ? 'Your workout' : `${current.user.name.split(' ')[0]}’s workout`;

  const block = async (person: { id: number; name: string }, leave: boolean) => {
    if (!(await askBlock(person))) return;
    if (leave) go('/friends', { replace: true });
    else list.drop((c) => c.user.id === person.id);
  };

  return (
    <Screen
      title={title}
      top={
        <BackBar
          title={title}
          parent="/friends"
          end={
            current && (
              <span className="flex gap-2">
                <IconButton icon="heart" label="Who reacted" onPress={() => setWho(true)} />
                <IconButton icon="more" label="Options" onPress={() => setMenu('menu')} />
              </span>
            )
          }
        />
      }
      foot={current ? <Composer composer={composer} /> : undefined}
    >
      {gone ? (
        <EmptyState
          pose="face-shock"
          title={seen.current ? 'This post is private now' : 'This post isn’t here.'}
          body="It may be private or deleted."
        >
          <Button href="/friends">Back to friends</Button>
        </EmptyState>
      ) : (
        <Loaded from={post} what="this post" bones={<><Bone h={300} /><Bone h={20} /><Bone h={60} /></>}>
          {() =>
            current && (
              <>
                <PostCard
                  post={current}
                  onChange={setShown}
                  open={false}
                  onComment={() => document.querySelector<HTMLInputElement>('#say-row input')?.focus()}
                />
                {current.exercises.length > 0 && (
                  <p className="t-s text-mute [overflow-wrap:anywhere]">{current.exercises.join(', ')}</p>
                )}
                <Loaded from={comments} what="the comments" bones={<Bone h={60} />}>
                  {() => (
                    <CommentList
                      comments={list}
                      composer={composer}
                      onMyPost={current.mine}
                      onReport={(commentId) => setReport({ kind: 'comment', id: commentId })}
                      onBlock={(person) => void block(person, false)}
                    />
                  )}
                </Loaded>
                <PostMenus
                  post={current}
                  open={menu}
                  setOpen={setMenu}
                  onChange={setShown}
                  onReport={() => { setMenu(null); setReport({ kind: 'post', id }); }}
                  onBlock={() => {
                    setMenu(null);
                    if (current.user.id !== null) void block({ id: current.user.id, name: whose(current) }, true);
                  }}
                />
              </>
            )
          }
        </Loaded>
      )}
      <WhoReacted sessionId={id} open={who} onClose={() => setWho(false)} />
      <ReportSheet
        target={report}
        onClose={() => setReport(null)}
        onSent={(t) => {
          if (t.kind === 'post') go('/friends', { replace: true });
          else list.drop((c) => c.id === t.id);
        }}
      />
    </Screen>
  );
}
