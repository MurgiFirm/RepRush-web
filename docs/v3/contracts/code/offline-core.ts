/**
 * The outbox engine: storage, the queue, the temp-id map and the flush loop.
 * It knows no feature. Each feature file registers a handler for its op kinds
 * with `registerOp`, so this file must import none of them (and no API).
 *
 * Whose queue this is, and whether it may be sent, is decided in `../account`.
 * Every op has its own storage name. One shared array had to be read, changed and
 * written back, and two tabs doing that at once lost whichever wrote first.
 *
 * Load-bearing: the keys and JSON shapes are on real phones holding unsent
 * workouts. Add to them; never rename or reshape. An op leaves the queue only
 * when the server took it, or by `removeOps`, or into the refused list, which
 * the person can see. Nothing is dropped in silence.
 */
import { account, canSend, dropMine, namesMine, readMine, sameAccount, writeMine } from '../account';

const OLD_QUEUE_KEY = 'reprush_outbox_v1'; // one array, before v3; moved over by adoptOldQueue
const OP = 'reprush_op_v2/';
const REFUSED = 'reprush_refused_v1/';
const MAP_KEY = 'reprush_id_map_v1';

/** A hung request on dead gym wifi must not hold the queue for minutes. */
const SEND_TIMEOUT_MS = 20_000;

// ─── Types ───────────────────────────────────────────────────────────────────

/** What every queued write has. `id` doubles as its idempotency key. */
export interface Op {
  id: string;
  kind: string;
  /** Place in line. Not a clock reading: the phone's clock can jump back. */
  n?: number;
  /** Set just before the first send. From then on the server may have it, reply or no reply. */
  tries?: number;
  firstTry?: number;
}

/** A write the server will never take, kept so the person can see it and try again. */
export interface RefusedOp { op: Op; reason: string; status: number | null; at: number }

/** Throw from `send` when an op can never work, for example when its workout never reached the server. */
export class Refused extends Error {}

interface OpHandler<T extends Op> {
  /** Replay the write. A throw is judged by `judge` below. Store what the reply says before returning: the op leaves the queue right after. */
  send(op: T): Promise<unknown>;
  /** True when this 4xx means the job is already done, such as deleting what is gone. */
  settled?(status: number, message: string, op: T): boolean;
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

export const read = readMine;

const roomMakers = new Set<() => void>();

/** Register something that can be thrown away when the phone is full, such as cached finished workouts. */
export const onFull = (free: () => void) => { roomMakers.add(free); };

/** False means it is NOT stored, only held by this page. The caller has to say so on screen. */
export function write(name: string, value: unknown): boolean {
  if (writeMine(name, value)) return true;
  roomMakers.forEach((free) => { try { free(); } catch { /* the next one may still help */ } });
  return writeMine(name, value);
}

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

// ─── Outbox ──────────────────────────────────────────────────────────────────

/** Ops the phone had no room for. `account` holds them in memory, so they show and send, but die with this page. */
const unsaved = new Set<string>();

function save(op: Op): boolean {
  const ok = write(OP + op.id, op);
  if (ok) unsaved.delete(op.id); else unsaved.add(op.id);
  return ok;
}

/** Split a pre-v3 queue into ops. Checked on every read, because an old tab may still be writing one. */
function adoptOldQueue() {
  const old = read<Op[] | null>(OLD_QUEUE_KEY, null);
  if (!Array.isArray(old)) return;
  // Far below any real `n`, so old writes keep their order and go first.
  const ops = old.map((op, i) => ({ ...op, n: op.n ?? i - 1e6 }));
  // Too full to hold both copies: free the old one first, then write.
  if (!ops.every((op) => write(OP + op.id, op))) { dropMine(OLD_QUEUE_KEY); ops.forEach(save); }
  dropMine(OLD_QUEUE_KEY);
}

/** Every waiting write, oldest first. */
export function getQueue<T extends Op = Op>(): T[] {
  adoptOldQueue();
  return namesMine(OP)
    .map((id) => read<Op | null>(OP + id, null))
    .filter((op): op is Op => !!op)
    .sort((a, b) => a.n! - b.n! || (a.id < b.id ? -1 : 1)) as T[];
}

export const pendingCount = () => getQueue().length;

/** False when the phone could not store it: it sends if this page stays open, and `syncState().full` is on. */
export function enqueue<T extends Op>(op: T): boolean {
  const queue = getQueue();
  const last = queue[queue.length - 1];
  const ok = save({ ...op, n: last ? Math.max(last.n! + 1, 1) : Date.now() });
  notify();
  return ok;
}

/** Take ops out by what they are, never by where they stand. */
export function removeOps<T extends Op = Op>(match: (op: T) => boolean) {
  for (const op of getQueue<T>()) if (match(op)) { dropMine(OP + op.id); unsaved.delete(op.id); }
  notify();
}

/** The refused list, oldest first. */
export const getRefused = (): RefusedOp[] =>
  namesMine(REFUSED)
    .map((id) => read<RefusedOp | null>(REFUSED + id, null))
    .filter((r): r is RefusedOp => !!r)
    .sort((a, b) => a.op.n! - b.op.n!);

/** Put refused ops back in line, in their old order. */
export function retryRefused(ids?: string[]) {
  for (const { op } of getRefused()) {
    if (ids && !ids.includes(op.id)) continue;
    if (save({ ...op, tries: undefined, firstTry: undefined })) dropMine(REFUSED + op.id);
  }
  notify();
  void flushOutbox();
}

/** Throw refused ops away. Only ever after the person said so. */
export function dropRefused(ids: string[]) {
  ids.forEach((id) => dropMine(REFUSED + id));
  notify();
}

/** What the offline line, the sync page and the workout page say. */
export const syncState = () => ({
  pending: pendingCount(),
  refused: getRefused().length,
  /** The login ran out. Everything waits; nothing is lost. */
  needsLogin: account() !== null && !canSend(),
  /** The phone is full and at least one write lives only in this page. */
  full: unsaved.size > 0,
});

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

type Verdict = 'wait' | 'done' | { reason: string; status: number | null };

/** What a failed send means. When in doubt it waits: a retry is free, a lost set is not. */
function judge(err: any, op: Op, handler: OpHandler<Op>, tries: number, firstTry: number): Verdict {
  if (err instanceof Refused) return { reason: err.message, status: null };
  const status = err?.response?.status;
  const body = err?.response?.data;
  // Only our own server's JSON counts. A 403 page from Cloudflare or a gym's
  // login wall says nothing about the set.
  if (!status || body?.statusCode !== status) return 'wait';
  // 401: the login ran out. `client.ts` has told `account`, so nothing more is sent until it is back.
  if ([401, 408, 409, 425, 429].includes(status)) return 'wait';
  const message = String(Array.isArray(body.message) ? body.message[0] : body.message ?? 'The server said no.');
  if (status >= 500) {
    // One op that always crashes the server must not hold back every later workout.
    const hopeless = tries >= 10 && Date.now() - firstTry > 3_600_000;
    return hopeless ? { reason: 'Something is wrong on our side with this one.', status } : 'wait';
  }
  return handler.settled?.(status, message, op) ? 'done' : { reason: message, status };
}

const withTimeout = <T,>(work: Promise<T>) => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('timeout')), SEND_TIMEOUT_MS); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/** Sends from the front, one at a time, so a set never goes before the workout that owns it. */
async function drain(): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  const followUps = new Map<string, () => Promise<unknown>>();
  const same = sameAccount();
  // Room may have appeared since.
  if (unsaved.size) getQueue().forEach((op) => { if (unsaved.has(op.id)) save(op); });

  for (let op = getQueue()[0]; op && same() && canSend(); op = getQueue()[0]) {
    const { id } = op;
    const handler = handlers.get(op.kind);
    // A kind nobody registered was probably written by a newer version of the
    // app (another tab, or a rollback). Keep it and everything behind it, in
    // order, until a build that understands it runs.
    if (!handler) { console.warn('[offline] unknown op, keeping it queued', op.kind); break; }

    const tries = (op.tries ?? 0) + 1;
    const firstTry = op.firstTry ?? Date.now();
    save({ ...op, tries, firstTry });
    try {
      await withTimeout(handler.send(op));
      // Someone else logged in meanwhile. The op stays in its owner's queue, and its id makes a second send harmless.
      if (!same()) return { synced, failed: 0 };
      const next = handler.after?.(op);
      if (next) followUps.set(next.key, next.run);
      synced++;
    } catch (err) {
      if (!same()) return { synced, failed: 0 };
      const verdict = judge(err, op, handler, tries, firstTry);
      if (verdict === 'wait') break;
      // Into the refused list first, out of the queue second.
      if (verdict !== 'done' && !write(REFUSED + id, { op, ...verdict, at: Date.now() })) break;
    }
    // By id: the queue may have changed while the request was out.
    removeOps((o) => o.id === id);
  }

  // Also reached when the queue is stuck: what did sync still needs its follow-up.
  for (const run of Array.from(followUps.values())) {
    if (!same()) break;
    try { await run(); } catch { /* still readable from the existing cache */ }
  }
  notify();
  return { synced, failed: pendingCount() };
}

let running: Promise<{ synced: number; failed: number }> | null = null;

/**
 * Replay the outbox. Calling it during a flush returns that same flush, so
 * waiting on it really waits. One tab sends at a time where the browser has Web
 * Locks. Without them two tabs may send one op twice, which the server's
 * idempotency key answers once, and removal by id keeps the rest safe.
 */
export function flushOutbox(): Promise<{ synced: number; failed: number }> {
  if (running) return running;
  const idle = async () => ({ synced: 0, failed: pendingCount() });
  if (typeof navigator === 'undefined' || navigator.onLine === false || !canSend()) return idle();
  const job = navigator.locks
    ? navigator.locks.request('reprush-flush', { ifAvailable: true }, (lock) => (lock ? drain() : idle()))
    : drain();
  running = Promise.resolve(job).finally(() => { running = null; });
  return running;
}

// ─── Reactivity ──────────────────────────────────────────────────────────────

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => {
    try { l(); } catch { /* a bad listener must not break the queue */ }
  });
}

/** Called after every change to the queue, the refused list or the sync state, also from another tab. */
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
  // Another tab ticked a set or sent one.
  window.addEventListener('storage', (e) => { if (!e.key || e.key.startsWith('reprush_')) notify(); });
  // Coming back to the app after a spell offline is also a good moment to try.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  // ...and a plain timer, because `online` is not reliable enough to be the only
  // trigger: gym wifi that stays associated but stops routing never fires it.
  // Idle cost is one look at the queue every 30 s.
  window.setInterval(() => { if (getQueue().length) run(); }, RETRY_MS);
  run();
}
