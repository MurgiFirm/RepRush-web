'use client';
/**
 * Loading, empty, error and offline: `useLoad`, `Loaded` and their parts
 * (cases 88 to 91).
 *
 * Why its own small cache: a screen must show the last answer at once in a gym
 * with no signal, and two parts of one screen must not ask twice.
 *
 * Load-bearing: the first render has no data on the server and on the phone
 * alike, so React can match them; saved data arrives in the layout effect,
 * before anything is painted.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { errorWords } from '@/lib/api/errors';
import type { Pose } from '../types';
import { Rep } from '../base/rep';
import { Button } from '../controls';
import { useMedia, useOnline } from './hooks';
import { useGo } from './nav';
import { accountId, readSaved, writeSaved } from './saved';

type Slot = {
  data?: unknown;
  at?: number;
  error?: string;
  /** Counts requests, so an older answer cannot land on a newer one. */
  seq: number;
  busy: Promise<void> | null;
  subs: Set<() => void>;
};

const slots = new Map<string, Slot>();

function slotFor(key: string): Slot {
  const full = `${accountId()}:${key}`;
  let slot = slots.get(full);
  if (!slot) slots.set(full, (slot = { seq: 0, busy: null, subs: new Set() }));
  return slot;
}

/** Older than this and coming back to the page fetches again. */
const FRESH_MS = 60_000;

function run(key: string, get: () => Promise<{ data: unknown }>, force: boolean): Promise<void> {
  const slot = slotFor(key);
  if (slot.busy && !force) return slot.busy;
  const mine = ++slot.seq;
  const owner = accountId();
  const tell = () => slot.subs.forEach((s) => s());
  if (slot.data === undefined) slot.error = undefined;
  slot.busy = Promise.resolve()
    .then(get)
    .then(
      ({ data }) => {
        if (mine !== slot.seq || owner !== accountId()) return;
        slot.data = data;
        slot.at = Date.now();
        slot.error = undefined;
        writeSaved(key, { at: slot.at, data });
      },
      (e) => {
        if (mine === slot.seq) slot.error = errorWords(e, 'Could not reach RepRush.');
      },
    )
    .finally(() => {
      if (mine === slot.seq) slot.busy = null;
      tell();
    });
  tell();
  return slot.busy;
}

/**
 * The answer of `get`, cached under `key` for this account. `stale` marks an
 * answer from before this mount, or one a refresh could not replace; `at` is
 * when it arrived. `reload` always asks again.
 */
export function useLoad<T>(key: string, get: () => Promise<{ data: T }>) {
  const latest = useRef(get);
  latest.current = get;
  const [, setTick] = useState(0);
  const [since, setSince] = useState<number | null>(null);

  useLayoutEffect(() => {
    const slot = slotFor(key);
    if (slot.data === undefined) {
      const saved = readSaved<{ at: number; data: T }>(key);
      if (saved) Object.assign(slot, { data: saved.data, at: saved.at });
    }
    const changed = () => setTick((n) => n + 1);
    slot.subs.add(changed);
    setSince(Date.now());
    changed();
    const fetchNow = () => void run(key, () => latest.current(), false);
    const front = () => {
      if (!document.hidden && Date.now() - (slot.at ?? 0) > FRESH_MS) fetchNow();
    };
    fetchNow();
    window.addEventListener('online', fetchNow);
    document.addEventListener('visibilitychange', front);
    return () => {
      slot.subs.delete(changed);
      window.removeEventListener('online', fetchNow);
      document.removeEventListener('visibilitychange', front);
    };
  }, [key]);

  const reload = useCallback(() => run(key, () => latest.current(), true), [key]);
  const slot = since === null ? null : slotFor(key);
  const data = slot?.data as T | undefined;
  return {
    data,
    loading: !slot || !!slot.busy,
    error: slot?.error,
    stale: data !== undefined && ((slot?.at ?? 0) < (since ?? 0) || !!slot?.error),
    at: slot?.at,
    reload,
  };
}

/** A grey shape where content will be. */
export function Bone({ h, w = '100%', round }: { h: number; w?: number | string; round?: boolean }) {
  return (
    <div
      aria-hidden
      className={`ks-bone k-loop max-w-full shrink-0 bg-raise ${round ? 'rounded-full' : 'rounded-card'}`}
      style={{ height: h, width: w }}
    />
  );
}

/** Rep, one line and one button: nothing here yet, or a message screen. */
export function EmptyState({ pose, title, body, children }: { pose: Pose; title: string; body: string; children?: ReactNode }) {
  const short = useMedia('(max-height: 640px)');
  const turned = useMedia('(max-height: 479px) and (max-width: 899px)');
  return (
    <div className="flex flex-col items-center gap-4 pt-10 text-center">
      <Rep pose={pose} height={turned ? 110 : short ? 150 : 220} />
      <h2 className="t-d1 ks-fit max-w-full [overflow-wrap:anywhere]">{title}</h2>
      <p className="max-w-full text-mute [overflow-wrap:anywhere]">{body}</p>
      {children && <div className="flex w-full flex-col gap-3 pt-2">{children}</div>}
    </div>
  );
}

/** Nothing to show: `what` reads inside a sentence, as in "your ranks". */
export function ErrorState({ what, onRetry }: { what: string; onRetry: () => void }) {
  const { online } = useOnline();
  const short = useMedia('(max-height: 640px)');
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <Rep pose="face-shock" height={short ? 96 : 150} />
      <p className="t-d2 ks-fit max-w-full [overflow-wrap:anywhere]">
        {online
          ? `Couldn’t load ${what}.`
          : `${what.charAt(0).toUpperCase()}${what.slice(1)} needs a connection the first time.`}
      </p>
      <Button kind="line" onPress={onRetry}>Try again</Button>
    </div>
  );
}

/**
 * When a saved answer is from: a time today, else the date.
 * shortcut: A4's `useFormat` formatters are not in this copy; use `day()` once merged.
 */
function when(at: number): string {
  const date = new Date(at);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

/**
 * Draws one `useLoad`: bones after 150 ms, then the data, `empty` for none, or
 * what went wrong. A failed refresh leaves the old data on screen.
 */
export function Loaded<T>({
  from, what, bones, empty, isEmpty, children,
}: {
  from: ReturnType<typeof useLoad<T>>;
  what: string;
  bones: ReactNode;
  empty?: ReactNode;
  isEmpty?: (d: T) => boolean;
  children: (d: T) => ReactNode;
}) {
  const waiting = from.data === undefined && !from.error;
  const [late, setLate] = useState(false);
  const hadBones = useRef(false);
  const { online } = useOnline();
  useEffect(() => {
    if (!waiting) return setLate(false);
    const timer = window.setTimeout(() => setLate(true), 150);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  if (from.data === undefined) {
    if (from.error) return <ErrorState what={what} onRetry={() => void from.reload()} />;
    if (late) hadBones.current = true;
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        {late && bones}
      </div>
    );
  }
  const none = isEmpty?.(from.data) || (Array.isArray(from.data) && from.data.length === 0);
  return (
    <>
      {/* Offline, the screen's own top line already says so: not once per card. */}
      {from.error && online && (
        <div role="status" className="ks-drop flex flex-wrap items-center justify-between gap-2 rounded-card bg-raise px-4 py-2">
          <p className="t-s min-w-0 flex-1 font-bold">
            Couldn’t refresh.{from.at ? ` This is from ${when(from.at)}.` : ''}
          </p>
          <Button kind="line" size="small" onPress={() => from.reload()}>Try again</Button>
        </div>
      )}
      {/* Content that replaced bones fades in; a saved answer simply is there. */}
      <div className={hadBones.current ? 'ks-swap' : 'contents'}>{none && empty ? empty : children(from.data)}</div>
    </>
  );
}

const changes = (n: number) => `${n} ${n === 1 ? 'change' : 'changes'}`;

/** The line under the top bar. `Screen` draws it; normally it is not there. */
export function OfflineLine() {
  const { online, pending, needsLogin } = useOnline();
  const go = useGo();
  const path = usePathname() ?? '/';
  // A set that is logged and sent at once must not make the page jump.
  const [slow, setSlow] = useState(false);
  const sending = online && pending > 0;
  useEffect(() => {
    if (!sending) return setSlow(false);
    const timer = window.setTimeout(() => setSlow(true), 1500);
    return () => window.clearTimeout(timer);
  }, [sending]);

  const login = online && needsLogin && pending > 0;
  const text = !online
    ? pending
      ? `Offline. ${changes(pending)} will send later.`
      : 'Offline. Everything you log is saved on this phone.'
    : login
      ? `Log in again to send ${changes(pending)}.`
      : sending && slow
        ? `Sending ${changes(pending)}…`
        : null;
  if (!text) return null;

  const box = 'mx-5 mb-2 block rounded-small bg-raise px-3 py-2 t-s font-bold';
  if (!login) return <p role="status" className={`ks-drop ${box}`}>{text}</p>;
  const href = `/login?again=1&next=${encodeURIComponent(path)}`;
  return (
    <a
      href={href}
      className={`ks-drop ${box} flex min-h-11 items-center underline underline-offset-4`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        go(href);
      }}
    >
      {text}
    </a>
  );
}

/** Put after a list: loads the next page 400 px before it is reached. */
export function MoreRows({ more, load }: { more: boolean; load: () => Promise<unknown> }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const mark = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const latest = useRef(load);
  latest.current = load;

  const next = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState('busy');
    try {
      await latest.current();
      setState('idle');
    } catch {
      setState('failed');
    } finally {
      busy.current = false;
    }
  }, []);

  // A new observer after each load: one still in view then asks for the page after.
  useEffect(() => {
    if (!more || state !== 'idle') return;
    const seen = new IntersectionObserver((e) => e[0].isIntersecting && void next(), { rootMargin: '400px' });
    seen.observe(mark.current!);
    return () => seen.disconnect();
  }, [more, state, next]);

  if (!more) return null;
  return (
    <div ref={mark} className="flex min-h-1 flex-col gap-2">
      {state === 'failed' ? (
        <>
          <p role="alert" className="t-s text-center text-mute">Couldn’t load more.</p>
          <Button kind="line" onPress={next}>Try again</Button>
        </>
      ) : (
        <>
          {state === 'busy' && <Bone h={52} />}
          <button
            type="button"
            onClick={() => void next()}
            className="sr-only focus:not-sr-only focus:min-h-11 focus:rounded-btn focus:bg-line focus:font-black"
          >
            Show more
          </button>
        </>
      )}
    </div>
  );
}
