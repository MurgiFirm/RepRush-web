'use client';
/**
 * The offline fallback (screen `offline`).
 *
 * The service worker serves this for any navigation it has no saved copy of, so
 * the address bar still holds the page that was asked for. It says what is
 * safe: someone reading it is mid-session in a basement.
 *
 * Every way out is a full load, not a router push: offline, only the worker's
 * saved documents can answer.
 */
import { useEffect, useState } from 'react';
import MessagePage from '@/components/layout/message-page';
import { Button } from '@/components/kit/controls';
import { getActiveSession } from '@/lib/active-session';
import { flushOutbox } from '@/lib/offline';

export default function OfflinePage() {
  const [signal, setSignal] = useState(false);
  const [workout, setWorkout] = useState<number | null>(null);

  useEffect(() => {
    setSignal(navigator.onLine);
    setWorkout(getActiveSession()?.id ?? null);
    let gone = false;
    const back = () => {
      if (gone) return;
      gone = true;
      void flushOutbox();
      if (window.location.pathname === '/offline') window.location.href = '/home';
      else window.location.reload();
    };
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, []);

  const main = signal ? 'line' : 'rush';
  const onward = workout !== null ? (
    <Button kind={main} onPress={() => { window.location.href = `/workout/session/${workout}`; }}>
      Back to my workout
    </Button>
  ) : (
    <Button kind={main} onPress={() => { window.location.href = '/home'; }}>Go to Home</Button>
  );
  const retry = (
    <Button kind={signal ? 'rush' : 'line'} onPress={() => window.location.reload()}>Try again</Button>
  );

  return (
    <MessagePage
      offlineLine={false}
      pose="drink"
      height={330}
      title={signal ? 'This page isn’t saved on your phone yet.' : 'No signal. No problem.'}
      body={
        signal
          ? 'It needs a connection the first time.'
          : 'Keep lifting. Your sets are saved on this phone and sync when you’re back online.'
      }
    >
      {signal ? <>{retry}{onward}</> : <>{onward}{retry}</>}
    </MessagePage>
  );
}
