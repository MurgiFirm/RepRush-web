'use client';
/**
 * What can be done with a post: my own (`mypost`, `editcaption`, who can see it)
 * or somebody else's (`theirpost`). One state says which sheet is open.
 */
import { useState } from 'react';
import { postsApi, type Post, type Privacy } from '@/lib/api/posts';
import {
  Button, Card, ListRow, OptionList, Sheet, TextField, ask, toast, useGo, useOnline,
} from '@/components/kit';

export type Menu = 'menu' | 'caption' | 'privacy' | null;

const PRIVACY: { value: Privacy; title: string; sub: string }[] = [
  { value: 'discovery', title: 'Everyone', sub: 'Shows up in Discovery' },
  { value: 'friends', title: 'Friends', sub: 'Just your friends' },
  { value: 'private', title: 'Only me', sub: 'Still counts for ranks' },
];

export default function PostMenus({
  post, open, setOpen, onChange, onReport, onBlock,
}: {
  post: Post;
  open: Menu;
  setOpen: (m: Menu) => void;
  onChange: (next: Post) => void;
  onReport: () => void;
  onBlock: () => void;
}) {
  const go = useGo();
  const { online } = useOnline();
  const needs = online ? undefined : 'This needs a signal.';
  const [busy, setBusy] = useState(false);
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<Privacy>(post.privacy);
  const tagged = post.tags.length > 0;

  const save = async (patch: { caption?: string; privacy?: Privacy }, back: Menu) => {
    setBusy(true);
    try {
      const { data } = await postsApi.edit(post.sessionId, patch);
      if (data) onChange(data);
      setOpen(back);
    } catch {
      toast('That didn’t save. Try again.', { bad: true });
    }
    setBusy(false);
  };

  const takeDown = async () => {
    const answer = await ask({
      title: 'Take this post down?',
      body: 'Its comments and reactions go. The workout stays in your history.',
      yes: 'Take it down',
      no: 'Keep it',
      danger: true,
    });
    if (answer !== 'yes') return;
    try {
      await postsApi.remove(post.sessionId);
      toast('Post deleted. The workout’s still yours.');
      go('/friends', { replace: true });
    } catch {
      toast('That didn’t go through. Try again.', { bad: true });
    }
  };

  const untag = async () => {
    setOpen(null);
    try {
      await postsApi.untagMe(post.sessionId);
      onChange({ ...post, tags: [] });
      toast('You’re not tagged any more');
    } catch {
      toast(needs ?? 'That didn’t go through. Try again.', { bad: true });
    }
  };

  if (!post.mine) {
    const name = post.user.name;
    return (
      <Sheet open={open === 'menu'} onClose={() => setOpen(null)} title={`${name}’s post`}>
        <Card>
          {post.user.username && <ListRow lead="user" title={`See ${name}’s profile`} href={`/u/${post.user.username}`} />}
          {tagged && <ListRow lead="close" title="Remove my tag" onPress={untag} />}
          <ListRow lead="help" title="Report this post" onPress={onReport} />
          <ListRow lead="lock" danger title={`Block ${name}`} onPress={onBlock} />
        </Card>
      </Sheet>
    );
  }

  const current = PRIVACY.find((p) => p.value === post.privacy);
  return (
    <>
      <Sheet open={open === 'menu'} onClose={() => setOpen(null)} title="Your post">
        <Card>
          <ListRow lead="edit" title="Edit caption" onPress={() => { setCaption(post.caption ?? ''); setOpen('caption'); }} />
          <ListRow lead="lock" title="Who can see it" sub={current?.title} onPress={() => { setPrivacy(post.privacy); setOpen('privacy'); }} />
          <ListRow lead="share" title="Share as a picture" href={`/share/workout/${post.sessionId}`} />
        </Card>
        <Button kind="line" disabled={!online} why={needs} onPress={takeDown}>Delete post</Button>
        <p className="t-s text-center text-mute">Deleting the post keeps the workout.</p>
      </Sheet>
      <Sheet open={open === 'caption'} onClose={() => setOpen(null)} title="Edit caption" dirty={caption !== (post.caption ?? '')}>
        <TextField label="Caption" value={caption} onChange={setCaption} max={300} lines={4} />
        <Button disabled={!online} why={needs} busy={busy} onPress={() => save({ caption }, null)}>Save</Button>
      </Sheet>
      <Sheet open={open === 'privacy'} onClose={() => setOpen(null)} title="Who can see it">
        <OptionList label="Who can see it" value={privacy} onChange={(v) => setPrivacy(v as Privacy)} options={PRIVACY} />
        <Button disabled={!online} why={needs} busy={busy} onPress={() => save({ privacy }, null)}>Save</Button>
      </Sheet>
    </>
  );
}
