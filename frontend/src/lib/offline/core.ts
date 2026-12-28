/**
 * The outbox engine: storage, the queue, the temp-id map and the flush loop.
 * It knows no feature. Each feature file registers a handler for its op kinds
 * with `registerOp`, so this file must import none of them (and no API).
 *
 * Storage is localStorage, not IndexedDB: a session is a few dozen sets (~5 KB),
 * which fits comfortably, and synchronous access keeps the logging path free of
 * races that a hand-rolled IDB wrapper would invite.
 *
 * Load-bearing: the key names and stored JSON shapes are on real phones holding
 * unsent workouts. Add to them; never rename or reshape.
 */
const QUEUE_KEY = 'reprush_outbox_v1';
const MAP_KEY = 'reprush_id_map_v1';

// ─── Types ───────────────────────────────────────────────────────────────────

/** What every queued write has. `id` doubles as its idempotency key. */
export interface Op {
  id: string;
  kind: string;
}

interface OpHandler<T extends Op> {
  /** Replay the write. Throwing keeps it queued, except a 4xx, which drops it. */
  send(op: T): Promise<unknown>;
  /**
   * Work to do once the whole queue has drained, asked for after each op that
   * was sent. Runs once per `key`, in first-asked order; failures are ignored.
   */
  after?(op: T): { key: string; run(): Promise<unknown> };
}

const handlers = new Map<string, OpHandler<Op>>();

/** Teach the flush loop one op kind. Call at module top level, from a file `index.ts` imports. */
export function registerOp<T extends Op>(kind: T['kind'], handler: OpHandler<T>) {
  handlers.set(kind, handler as unknown as OpHandler<Op>);
}

// ─── Storage helpers ─────────────────────────────────────────────────────────

const canStore = () => typeof window !== 'undefined';

export function read<T>(key: string, fallback: T): T {
  if (!canStore()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown) {
  if (!canStore()) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exhausted — the queue is the thing worth keeping, so fail loudly in
    // dev but never throw into the logging path.
    console.warn('[offline] could not persist', key);
  }
}

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

// ─── Outbox ──────────────────────────────────────────────────────────────────

export const getQueue = <T extends Op = Op>(): T[] => read<T[]>(QUEUE_KEY, []);
export const setQueue = (q: Op[]) => { write(QUEUE_KEY, q); notify(); };

export const pendingCount = () => getQueue().length;

export function enqueue<T extends Op>(op: T) {
  setQueue([...getQueue(), op]);
}

// Temp session ids are negative so they can never collide with server ids.
const isTempId = (id: number) => id < 0;

export const getIdMap = (): Record<string, number> => read(MAP_KEY, {});
export const setIdMap = (m: Record<string, number>) => write(MAP_KEY, m);

/** Resolve a possibly-temporary session id to its real one, if known. */
export function resolveSessionId(id: number): number {
  if (!isTempId(id)) return id;
  return getIdMap()[String(id)] ?? id;
}

// ─── Flush ───────────────────────────────────────────────────────────────────

let flushing = false;

/**
 * Replay the outbox in order. Stops at the first failure and keeps the rest
 * queued, so ordering is never broken — a set can't sync before the session
 * that owns it. 4xx responses are dropped rather than retried forever, since
 * they can't succeed on a retry (e.g. a set whose session was deleted).
 */
export async function flushOutbox(): Promise<{ synced: number; failed: number }> {
  if (flushing) return { synced: 0, failed: 0 };
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { synced: 0, failed: 0 };
  flushing = true;
  let synced = 0;
  let blocked = false;
  const followUps = new Map<string, () => Promise<unknown>>();

  try {
    while (true) {
      const queue = getQueue();
      if (!queue.length) break;
      const op = queue[0];

      const handler = handlers.get(op.kind);
      // A kind nobody registered was probably written by a newer version of the
      // app (another tab, or a rollback). Dropping it would lose someone's data
      // for good, so keep it and everything behind it, in order, until a build
      // that understands it runs.
      if (!handler) {
        console.warn('[offline] unknown op, keeping it queued', op.kind);
        blocked = true;
        break;
      }

      try {
        await handler.send(op);
        const next = handler.after?.(op);
        if (next) followUps.set(next.key, next.run);

        setQueue(getQueue().slice(1));
        synced++;
      } catch (err: any) {
        const status = err?.response?.status;
        if (status && status >= 400 && status < 500) {
          // Permanently unacceptable — drop it so the queue can drain.
          console.warn('[offline] dropping unsyncable op', op.kind, status);
          setQueue(getQueue().slice(1));
          continue;
        }
        return { synced, failed: getQueue().length };
      }
    }
  } finally {
    flushing = false;
  }

  // Also reached when an unknown op blocks the queue: what did sync still needs
  // its follow-up.
  for (const run of Array.from(followUps.values())) {
    try {
      await run();
    } catch { /* still readable from the existing cache */ }
  }

  notify();
  return { synced, failed: blocked ? getQueue().length : 0 };
}

// ─── Reactivity ──────────────────────────────────────────────────────────────

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => {
    try { l(); } catch { /* a bad listener must not break the queue */ }
  });
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

let autoSyncStarted = false;

/** How often to retry a non-empty queue when no event has prompted us. */
const RETRY_MS = 30_000;

/** Flush whenever the browser regains connectivity, and once on load. */
export function startAutoSync() {
  if (typeof window === 'undefined' || autoSyncStarted) return;
  autoSyncStarted = true;
  const run = () => { void flushOutbox(); };
  window.addEventListener('online', run);
  // Coming back to the app after a spell offline is also a good moment to try.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  // ...and a plain timer, because `online` is not reliable enough to be the only
  // trigger: gym wifi that stays associated but stops routing never fires it, so
  // a session finished on a dead connection would sit in localStorage until the
  // app was next backgrounded and reopened. Idle cost is one `getQueue()` read
  // every 30s, and nothing at all once the queue is empty.
  window.setInterval(() => { if (getQueue().length) run(); }, RETRY_MS);
  run();
}
