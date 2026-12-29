'use client';
/**
 * The error screen (`oops`), for a render error in any segment below the root
 * layout. Without it a thrown error in one card blanks the whole screen, which
 * mid-session reads as "the app ate my sets".
 *
 * So it says the opposite, and it is true: the outbox lives in localStorage and
 * is drained by `OutboxSync` in the root layout, outside this boundary.
 *
 * Load-bearing: a page that breaks on its saved data would break again on every
 * retry. So a second failure on the same address first drops the saved screen
 * answers, and only those: never the queue, the workout or the login.
 */
import { useEffect, useState } from 'react';
import MessagePage from '@/components/layout/message-page';
import { Button } from '@/components/kit/controls';
import { dropMine, namesMine } from '@/lib/account';
import { pendingCount } from '@/lib/offline';

/** The last "Try again", to tell a repeat from a new failure. */
let last: { path: string; at: number } | null = null;

const RELOADED = 'reprush_chunk_reload';

/** What screens keep so they can draw before the server answers. All of it can be asked again. */
function dropSavedScreens() {
  namesMine('reprush_load_v1/').forEach((rest) => dropMine(`reprush_load_v1/${rest}`));
  ['reprush_home_v1', 'reprush_ranks_v1', 'reprush_profile_v1'].forEach(dropMine);
}

/** A chunk that is gone means a new build went out: reload once, not forever. */
function reloadForNewBuild(error: Error): boolean {
  if (error.name !== 'ChunkLoadError') return false;
  if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return false;
  sessionStorage.setItem(RELOADED, String(Date.now()));
  window.location.reload();
  return true;
}

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [queued, setQueued] = useState(0);
  const [again] = useState(
    () => !!last && last.path === window.location.pathname && Date.now() - last.at < 60_000,
  );
  const [onHome] = useState(() => window.location.pathname === '/home');

  useEffect(() => {
    if (reloadForNewBuild(error)) return;
    setQueued(pendingCount());
    // The digest is all a production build keeps; without it a report cannot be
    // matched to a stack.
    console.error('[reprush] render error', error.digest ?? '', error);
  }, [error]);

  const retry = () => {
    last = { path: window.location.pathname, at: Date.now() };
    reset();
  };
  const startClean = () => {
    dropSavedScreens();
    // A full load, not a router push: the broken state is in memory too.
    if (onHome) window.location.reload();
    else window.location.href = '/home';
  };

  return (
    <MessagePage
      pose="face-shock"
      height={300}
      title="That wasn’t me."
      body={
        queued > 0
          ? `Something broke on our side. Your sets are safe: ${queued} ${queued === 1 ? 'change is' : 'changes are'} saved on this phone and will send.`
          : 'Something broke on our side. Your sets are safe.'
      }
      note={error.digest && `Reference ${error.digest}`}
    >
      {again ? (
        <Button onPress={startClean}>{onHome ? 'Start over' : 'Take me home'}</Button>
      ) : (
        <Button onPress={retry}>Try again</Button>
      )}
    </MessagePage>
  );
}
