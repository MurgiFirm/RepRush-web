'use client';
/**
 * Your profile as a link and a QR code, for the person standing next to you.
 *
 * Load-bearing: the card is light in every theme, because many camera apps fail
 * on a light-on-dark code.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Avatar, BackBar, Bone, Button, Card, EmptyState, ErrorState, Screen, toast, useGo, useLoad,
} from '@/components/kit';
import { Qr } from '@/components/social/qr';
import { meApi } from '@/lib/api/me';
import { usePrefs } from '@/lib/prefs';

export default function ShareProfilePage() {
  const me = useLoad('profile/me', () => meApi.overview());
  const { prefs } = usePrefs();
  const go = useGo();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const head = me.data?.header;
  // Built only once the data is in, which is always on the phone.
  const link = head?.username ? `${window.location.origin}/u/${head.username}` : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!);
    } catch {
      toast('Couldn’t copy. Press and hold the link instead.', { bad: true });
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: 'RepRush', url: link! });
    } catch (e) {
      // Closing the share sheet is not a failure.
      if ((e as Error).name !== 'AbortError') await copy();
    }
  };

  return (
    <Screen
      title="Share"
      top={<BackBar title="Share" parent="/profile" />}
      foot={link ? (
        <>
          <Button onPress={share}>Share link</Button>
          <Button kind="line" onPress={copy}>{copied ? 'Copied' : 'Copy link'}</Button>
        </>
      ) : undefined}
    >
      {!head ? (
        me.error ? <ErrorState what="your profile" onRetry={() => void me.reload()} /> : <Bone h={360} />
      ) : !link ? (
        <EmptyState pose="point" title="Pick a username first" body="Your link is made from it.">
          <Button onPress={() => go('/profile/edit')}>Pick a username</Button>
        </EmptyState>
      ) : (
        <>
          <Card tone="chalk" hero>
            <div className="flex flex-col items-center gap-3 text-center">
              <Avatar size={84} person={{ name: head.name, avatarId: head.avatarId, profileImage: head.profileImage }} />
              <p className="t-d2 max-w-full [overflow-wrap:anywhere]">{head.username}</p>
              {/* 200 px of code and its border of four empty modules. */}
              <div className="aspect-square w-full max-w-[256px] rounded-card bg-chalk text-ink">
                <Qr value={link} quiet={4} />
              </div>
              <p className="t-s font-bold">Scan to see my ranks</p>
              <p className="t-xs max-w-full select-all [overflow-wrap:anywhere]">{link}</p>
            </div>
          </Card>
          {prefs.privateProfile && (
            <Card href="/profile/settings">
              <p className="t-s">Your profile is private. People who aren’t friends see only your name.</p>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
