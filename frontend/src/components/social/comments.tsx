'use client';
/**
 * The comments under a post, and the box to write one (`post`, `commentmenu`).
 *
 * Load-bearing: a comment that did not send gives its words back. Comments are
 * not queued, so losing the text here loses it for good.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { postsApi, type PostComment } from '@/lib/api/posts';
import {
  Avatar, Button, Card, IconButton, ListRow, Sheet, TextField, ago, toast, useOnline, useUnsavedGuard,
} from '@/components/kit';

const PAGE = 20;
const UNDO_MS = 5000;

export function useComments(sessionId: number, loaded: PostComment[] | null | undefined, onCount: (n: number) => void) {
  const [added, setAdded] = useState<PostComment[]>([]);
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const waiting = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const known = new Set(loaded?.map((c) => c.id));
  const list = [...(loaded ?? []), ...added.filter((c) => !known.has(c.id))].filter((c) => !hidden.has(c.id));

  const count = loaded ? list.length : null;
  const report = useRef(onCount);
  report.current = onCount;
  useEffect(() => {
    if (count !== null) report.current(count);
  }, [count]);

  const hide = (id: number, on: boolean) =>
    setHidden((h) => {
      const next = new Set(h);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // Gone at once, sent after the Undo has had its chance, or on the way out.
  const remove = (id: number) => {
    hide(id, true);
    const send = () => {
      waiting.current.delete(id);
      postsApi.deleteComment(id).catch(() => {
        hide(id, false);
        toast('That comment didn’t delete.', { bad: true });
      });
    };
    waiting.current.set(id, setTimeout(send, UNDO_MS));
    toast('Comment deleted', {
      undo: () => {
        clearTimeout(waiting.current.get(id));
        waiting.current.delete(id);
        hide(id, false);
      },
    });
  };
  useEffect(() => {
    const due = waiting.current;
    return () => {
      due.forEach((timer, id) => {
        clearTimeout(timer);
        void postsApi.deleteComment(id).catch(() => {});
      });
      due.clear();
    };
  }, []);

  return {
    list,
    add: (c: PostComment) => setAdded((a) => [...a, c]),
    drop: (test: (c: PostComment) => boolean) => list.filter(test).forEach((c) => hide(c.id, true)),
    remove,
    sessionId,
  };
}

type Pending = { key: number; text: string; failed: boolean };

/** The sending side: the field, and what happens to words that did not arrive. */
export function useComposer(sessionId: number, add: (c: PostComment) => void) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState<Pending[]>([]);
  const [returned, setReturned] = useState(false);
  const keys = useRef(0);
  const field = useRef('');
  field.current = text;
  useUnsavedGuard(text.trim().length > 0);

  const send = async (words: string) => {
    const body = words.trim();
    if (!body) return;
    const key = ++keys.current;
    setPending((p) => [...p, { key, text: body, failed: false }]);
    try {
      const { data } = await postsApi.comment(sessionId, body);
      add(data);
      setPending((p) => p.filter((x) => x.key !== key));
    } catch {
      // Back into the field, unless something new has been typed since.
      if (!field.current.trim()) {
        setText(body);
        setReturned(true);
        setPending((p) => p.filter((x) => x.key !== key));
      } else {
        setPending((p) => p.map((x) => (x.key === key ? { ...x, failed: true } : x)));
      }
    }
  };

  const submit = () => {
    const words = field.current;
    setText('');
    setReturned(false);
    void send(words);
  };
  const retry = (item: Pending) => {
    setPending((p) => p.filter((x) => x.key !== item.key));
    void send(item.text);
  };

  return { text, setText: (s: string) => { setText(s); if (!s) setReturned(false); }, pending, returned, submit, retry };
}

export function Composer({ composer }: { composer: ReturnType<typeof useComposer> }) {
  const { online } = useOnline();
  const blank = !composer.text.trim();
  return (
    <div className="flex flex-col gap-2 pb-3">
      {composer.returned && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2">
          <p className="t-s min-w-0 flex-1 font-bold text-rush-text">Didn’t send. Your words are still here.</p>
          <Button kind="line" size="small" onPress={composer.submit}>Try again</Button>
        </div>
      )}
      <div className="flex items-start gap-3" id="say-row">
        <div className="min-w-0 flex-1">
          <TextField
            label="Comment"
            hideLabel
            placeholder="Say something nice. Or don’t."
            value={composer.text}
            onChange={composer.setText}
            max={500}
            onSubmit={online && !blank ? composer.submit : undefined}
          />
        </div>
        {/* As tall as the field, which has a line under it for the count. */}
        <div className="flex h-14 shrink-0 items-center">
          <Button size="small" disabled={blank || !online} why={online ? undefined : 'Comments need a signal.'} onPress={composer.submit}>
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}

function Bubble({ comment, greyed, onMore }: { comment: PostComment; greyed?: boolean; onMore?: () => void }) {
  const name = comment.mine ? 'You' : comment.user.name;
  return (
    <div className={`flex items-start gap-3 ${greyed ? 'opacity-50' : ''}`}>
      <Avatar size={40} person={comment.user} />
      <div className="flex min-w-0 flex-1 items-start gap-2 rounded-card bg-surface px-4 py-2.5">
        <div className="min-w-0 flex-1">
          {comment.user.username ? (
            <Link href={`/u/${comment.user.username}`} className="t-s font-black">{name}</Link>
          ) : (
            <span className="t-s font-black">{name}</span>
          )}
          {/* Plain text: never HTML, and links are only letters. */}
          <p className="whitespace-pre-line [overflow-wrap:anywhere]">{comment.text}</p>
          <span className="t-xs text-mute">{greyed ? 'Sending…' : ago(comment.createdAt)}</span>
        </div>
        {onMore && <IconButton icon="more" plain label={`Options for ${name}’s comment`} onPress={onMore} />}
      </div>
    </div>
  );
}

export function CommentList({
  comments, composer, onMyPost, onReport, onBlock,
}: {
  comments: ReturnType<typeof useComments>;
  composer: ReturnType<typeof useComposer>;
  onMyPost: boolean;
  onReport: (id: number) => void;
  onBlock: (person: { id: number; name: string }) => void;
}) {
  const [all, setAll] = useState(false);
  const [menu, setMenu] = useState<PostComment | null>(null);
  const { list } = comments;
  const shown = all ? list : list.slice(-PAGE);
  const close = () => setMenu(null);

  return (
    <div className="flex flex-col gap-3">
      {shown.length < list.length && (
        <Button kind="line" size="small" onPress={() => setAll(true)}>Show earlier comments</Button>
      )}
      {!list.length && !composer.pending.length && <p className="text-mute">No comments yet. Somebody has to start.</p>}
      {shown.map((c) => <Bubble key={c.id} comment={c} onMore={() => setMenu(c)} />)}
      {composer.pending.map((p) =>
        p.failed ? (
          <Card key={p.key}>
            <p className="[overflow-wrap:anywhere]">{p.text}</p>
            <Button kind="line" size="small" onPress={() => composer.retry(p)}>Try again</Button>
          </Card>
        ) : (
          <p key={p.key} className="rounded-card bg-surface px-4 py-2.5 opacity-50 [overflow-wrap:anywhere]">{p.text}</p>
        ),
      )}

      <Sheet open={!!menu} onClose={close} title="Comment">
        {menu && (
          <Card>
            {menu.mine || onMyPost ? (
              <ListRow
                lead="close"
                end="none"
                title={menu.mine ? 'Delete comment' : 'Remove comment'}
                onPress={() => { close(); comments.remove(menu.id); }}
              />
            ) : null}
            {!menu.mine && menu.user.id !== null && (
              <>
                <ListRow lead="help" title="Report this comment" onPress={() => { close(); onReport(menu.id); }} />
                <ListRow
                  lead="lock"
                  danger
                  title={`Block ${menu.user.name}`}
                  onPress={() => { close(); onBlock({ id: menu.user.id as number, name: menu.user.name }); }}
                />
              </>
            )}
          </Card>
        )}
      </Sheet>
    </div>
  );
}
