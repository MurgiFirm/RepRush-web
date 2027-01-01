'use client';
/**
 * Your own profile: who you are, how you're doing, and one tap to everything
 * that is yours.
 *
 * Why `?view=` is still read: every old link, saved or inside an old panel, is
 * `/profile?view=x`, and each one now lives at `/profile/x`.
 */
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  BackBar, Bone, Button, ErrorState, IconButton, Portrait, Screen, useLoad,
} from '@/components/kit';
import { Cards, Doors } from '@/components/profile/own';
import { meApi } from '@/lib/api/me';
import { rewardsApi } from '@/lib/api/rewards';
import { usePrefs } from '@/lib/prefs';
import { claimable } from '@/lib/profile-cards';

const RENAMED: Record<string, string> = { statistics: 'stats', consumables: 'health/supplements' };

function oldAddress(params: URLSearchParams): string | null {
  const view = params.get('view');
  if (!view || !/^[a-z-]+$/.test(view)) return null;
  const keep = new URLSearchParams();
  for (const name of ['from', 'routine']) {
    const value = params.get(name);
    if (value) keep.set(name, value);
  }
  const query = keep.toString();
  return `/profile/${RENAMED[view] ?? view}${query ? `?${query}` : ''}`;
}

function Profile() {
  const router = useRouter();
  const moved = oldAddress(useSearchParams());
  useEffect(() => {
    if (moved) router.replace(moved);
  }, [moved, router]);
  return moved ? null : <Own />;
}

function Own() {
  const me = useLoad('profile/me', () => meApi.overview());
  const cards = useLoad('profile/cards', () => meApi.cards());
  const game = useLoad('game/me', () => rewardsApi.me());
  const { prefs } = usePrefs();
  const data = me.data;
  const head = data?.header;
  const title = head?.cosmetics.title.label;

  return (
    <Screen
      title="Profile"
      top={(
        <BackBar
          title={head ? head.username || head.name : 'Profile'}
          end={<IconButton icon="gear" label="Settings" href="/profile/settings" />}
        />
      )}
    >
      {head ? (
        <>
          <Portrait
            person={{ name: head.name, avatarId: head.avatarId, profileImage: head.profileImage }}
            banner={head.cosmetics.banner.free ? null : head.cosmetics.banner.paint}
          />
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-[1_1_10rem] flex-col">
              <p className="t-d1 [overflow-wrap:anywhere]">{head.name}</p>
              {title && <p className="t-s text-mute">{`Title: ${title}`}</p>}
            </div>
            <Button kind="line" size="small" href="/profile/edit">Edit</Button>
          </div>
        </>
      ) : !me.error && (
        <>
          <Bone h={180} />
          <Bone h={48} />
        </>
      )}

      <Doors claim={game.data ? claimable(game.data.quests) : 0} />

      {data && cards.data ? (
        <>
          <Cards list={cards.data} data={data} rewards={game.data} first={prefs.weekStart} />
          <Button kind="line" href="/profile/layout">Rearrange my profile</Button>
        </>
      ) : me.error || cards.error ? (
        <ErrorState what="your profile" onRetry={() => { void me.reload(); void cards.reload(); }} />
      ) : (
        <>
          <Bone h={200} />
          <Bone h={96} />
        </>
      )}
    </Screen>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <Profile />
    </Suspense>
  );
}
