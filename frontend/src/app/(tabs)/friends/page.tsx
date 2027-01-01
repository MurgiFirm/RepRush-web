'use client';
/**
 * The Friends tab: the feed (screens `feed`, `discover`), and the doors to
 * friends, boards and invites. `?tab=` and `?feed=` pick what shows.
 */
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { postsApi, type Post } from '@/lib/api/posts';
import { peopleApi } from '@/lib/api/people';
import { getPrefs } from '@/lib/feedback';
import { usePaged } from '@/lib/use-paged';
import DiscoverGrid from '@/components/social/discover-grid';
import RankHelp from '@/components/strength/rank-help';
import { PostCard } from '@/components/social/post-card';
import {
  Bone, Button, ChipRow, EmptyState, Loaded, MoreRows, Screen, SegmentedTabs, TopBar, useGo, useLoad,
} from '@/components/kit';
import OldTabs from './old-tabs';

const TABS = [
  { value: 'feed', label: 'Feed', href: '/friends' },
  { value: 'list', label: 'Friends', href: '/friends?tab=list' },
  { value: 'boards', label: 'Boards', href: '/friends?tab=boards' },
  { value: 'invites', label: 'Invites', href: '/friends?tab=invites' },
];
const OLD = { list: 'friends', boards: 'boards', invites: 'referrals' } as const;

export default function FriendsPage() {
  return (
    <Suspense>
      <Friends />
    </Suspense>
  );
}

function Friends() {
  const params = useSearchParams();
  const go = useGo();
  const wanted = params.get('tab') ?? '';
  const tab = wanted in OLD ? (wanted as keyof typeof OLD) : 'feed';
  const scope = params.get('feed') === 'discovery' ? 'discovery' : 'friends';
  const [help, setHelp] = useState(false);

  return (
    <Screen title="Friends" top={<TopBar action={{ icon: 'help', label: 'How ranks work', onPress: () => setHelp(true) }} />}>
      <SegmentedTabs label="Friends" tabs={TABS} value={tab} />
      {tab === 'feed' ? (
        <>
          <ChipRow
            label="Which feed"
            value={scope}
            items={[{ value: 'friends', label: 'Friends' }, { value: 'discovery', label: 'Discovery' }]}
            onChange={(v) => go(v === 'discovery' ? '/friends?feed=discovery' : '/friends', { replace: true })}
          />
          <Feed key={scope} scope={scope} />
        </>
      ) : (
        <OldTabs tab={OLD[tab]} goTo={(to) => go(`/friends?tab=${to}`)} />
      )}
      <RankHelp open={help} onClose={() => setHelp(false)} />
    </Screen>
  );
}

function Feed({ scope }: { scope: 'friends' | 'discovery' }) {
  const feed = usePaged(
    `social/feed/${scope}`,
    (before) => postsApi.feed(scope, before),
    (p) => ({ rows: p.posts, next: p.nextCursor }),
    (post: Post) => post.sessionId,
  );
  const [big, setBig] = useState(false);
  useEffect(() => setBig(getPrefs().biggerDiscoveryPosts), []);
  const change = (next: Post) => feed.change(next.sessionId, () => next);

  return (
    <Loaded from={feed.first} what="the feed" bones={<><Bone h={320} /><Bone h={320} /></>}>
      {() => {
        if (!feed.rows.length) return scope === 'friends' ? <QuietFriends /> : (
          <EmptyState pose="idle" title="Nothing here yet." body="Posts you share with everyone show up here." />
        );
        return (
          <>
            {scope === 'discovery' && !big ? (
              <DiscoverGrid posts={feed.rows} />
            ) : (
              feed.rows.map((post) => <PostCard key={post.sessionId} post={post} onChange={change} />)
            )}
            <MoreRows more={feed.more} load={feed.loadMore} />
          </>
        );
      }}
    </Loaded>
  );
}

/** An empty friends feed: no friends yet, or friends who have posted nothing. */
function QuietFriends() {
  const list = useLoad('social/friends', () => peopleApi.friends());
  if (!list.data) return <Bone h={300} />;
  if (!list.data.friends.length) {
    return (
      <EmptyState
        pose="sad"
        title="Just us, then."
        body="Lifting’s better when someone’s trying to beat you. Bring a friend and you both get 100 Spark."
      >
        <Button href="/friends?tab=list">Add a friend</Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState pose="sleep" title="Quiet in here." body="Nobody’s posted yet. Finish a workout and go first.">
      <Button href="/workout">Start a workout</Button>
    </EmptyState>
  );
}
