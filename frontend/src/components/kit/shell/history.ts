/**
 * The one owner of the browser's history: entry numbers, the places visited,
 * the entries behind open sheets, unsaved-typing guards and the cold-link step.
 *
 * Why one module: the phone's Back, the arrows, the tabs and every sheet move
 * the same list. Two owners would each undo the other's moves.
 *
 * Load-bearing:
 * - `pushState` and `replaceState` are wrapped so every entry carries `rr`, its
 *   number. Next keeps its own keys there; ours are only ever added.
 * - The popstate listener is a capture listener, so it runs before Next's and
 *   can keep a move to itself (`stopImmediatePropagation`).
 * - Sheets are not pushed one by one. `reconcile` makes the history's depth
 *   (`rrOv`) equal the number of open layers, once per tick, so closing one
 *   sheet and opening another is no move at all.
 */
import { ask } from './ask';
import { backTarget, popPlan, type Entry } from './nav-rules';

/** An open sheet or question. `close(true)` closes without asking. */
export type Layer = { close: (force?: boolean) => void; dirty: () => boolean };
/** One `useUnsavedGuard`. `scope` is the sheet it sits in, or null for a page. */
export type Guard = { dirty: boolean; scope: object | null };
type Router = { push: (href: string) => void; replace: (href: string) => void };

const STORE = 'reprush_nav_v1';
const layers: Layer[] = [];
const guards: Guard[] = [];
const parents: { up: string }[] = [];
let places: string[] = [];
let at: Entry = { n: 0, ov: 0, path: '' };
let router: Router | null = null;
let installed = false;
/** Set while we move the history ourselves; called when the browser arrives. */
let arrived: (() => void) | null = null;
const waiting: (() => void)[] = [];
/** The next move was already agreed to: don't ask again. */
let confirmed = false;
/** Where the cold-link arrow wants to land, when it is not what the entry says. */
let upNext: string | null = null;
let asking = false;
let backing = false;

const pathOf = (url?: string | URL | null) => {
  const u = new URL(url ?? window.location.href, window.location.href);
  return u.pathname + u.search;
};

const read = (): Entry => {
  const s = window.history.state;
  return { n: typeof s?.rr === 'number' ? s.rr : at.n, ov: s?.rrOv ?? 0, path: pathOf() };
};

function remember(push: boolean) {
  at = read();
  if (push) places.length = at.n;
  places[at.n] = at.path;
  try { window.sessionStorage.setItem(STORE, JSON.stringify(places)); } catch { /* storage off: the arrow replaces */ }
}

function wrap(kind: 'pushState' | 'replaceState') {
  const native = window.history[kind].bind(window.history);
  window.history[kind] = (data: unknown, unused: string, url?: string | URL | null) => {
    const old = window.history.state;
    const base = typeof old?.rr === 'number' ? old.rr : at.n;
    const next: Record<string, unknown> = { ...(data as object | null), rr: kind === 'pushState' ? base + 1 : base };
    // Next drops unknown keys when it rewrites an entry's address.
    if (kind === 'replaceState' && pathOf(url) === pathOf())
      for (const key of ['rrOv', 'rrCopy']) if (!(key in next) && old?.[key]) next[key] = old[key];
    native(next, unused, url);
    remember(kind === 'pushState');
  };
}

/** Starts watching, once. Call it from an effect; `r` is Next's router. */
export function install(r?: Router): void {
  if (r) router = r;
  if (installed || typeof window === 'undefined') return;
  installed = true;
  wrap('pushState');
  wrap('replaceState');
  if (typeof window.history.state?.rr === 'number') {
    try { places = JSON.parse(window.sessionStorage.getItem(STORE) ?? '[]'); } catch { places = []; }
  }
  window.history.replaceState({ ...window.history.state }, '');
  window.addEventListener('popstate', onPop, true);
  window.addEventListener('click', coldStep, true);
  window.addEventListener('keydown', coldStep, true);
  sync();
}

/**
 * A link opened cold has nothing behind it, so Back would leave the app. On the
 * first tap or key the page adds one entry for itself; Back from it then shows
 * the parent. It must wait for the tap: Chrome skips entries made without one.
 */
function coldStep(e: Event) {
  if (e instanceof KeyboardEvent && (e.key === 'Escape' || e.metaKey || e.ctrlKey || e.altKey)) return;
  const s = window.history.state;
  const up = parents[parents.length - 1]?.up;
  if (!up || !s || s.rr !== 0 || s.rrUp || s.rrCopy || layers.length) return;
  window.history.replaceState({ ...s, rrUp: up }, '');
  window.history.pushState({ ...s, rrUp: 0, rrCopy: 1 }, '');
}

/** Registers the mounted page's parent, for the cold-link step. Returns the undo. */
export function setParent(up: string): () => void {
  const entry = { up };
  parents.push(entry);
  return () => { parents.splice(parents.indexOf(entry), 1); };
}

/** Moves the history without Next hearing of it. */
function travel(delta: number): Promise<void> {
  return new Promise((done) => {
    if (!delta) return done();
    const start = () => {
      // A move past either end never arrives: don't wait for ever.
      const timer = window.setTimeout(() => arrived?.(), 1000);
      arrived = () => {
        window.clearTimeout(timer);
        arrived = null;
        done();
        const next = waiting.shift();
        if (next) next();
        else reconcile();
      };
      window.history.go(delta);
    };
    if (arrived) waiting.push(start);
    else start();
  });
}

/** Resolves once the history has caught up with what is open. */
export function settled(): Promise<void> {
  return new Promise((done) => {
    const check = () => (arrived || waiting.length ? window.setTimeout(check, 10) : done());
    queueMicrotask(check);
  });
}

function reconcile() {
  if (!installed || arrived) return;
  const have = read().ov;
  const want = layers.length;
  for (let i = have + 1; i <= want; i++) window.history.pushState({ ...window.history.state, rrOv: i, rrUp: 0, rrCopy: 0 }, '');
  if (have > want) {
    const address = pathOf();
    void travel(want - have).then(() => {
      // A page may have rewritten its address while the sheet was open.
      if (read().ov === 0 && pathOf() !== address) window.history.replaceState(window.history.state, '', address);
    });
  }
}

const sync = () => queueMicrotask(reconcile);

/** True when leaving the page would lose typing. */
const blocked = () => !!guards[guards.length - 1]?.dirty || layers.some((l) => l.dirty());

const unload = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  e.returnValue = '';
};

/** Call when anything dirty may have changed. */
export function watchUnload(): void {
  if (blocked()) window.addEventListener('beforeunload', unload);
  else window.removeEventListener('beforeunload', unload);
}

/** Adds a sheet or question on top. Returns the call that takes it away. */
export function openLayer(layer: Layer): () => void {
  layers.push(layer);
  sync();
  watchUnload();
  return () => {
    const i = layers.indexOf(layer);
    if (i < 0) return;
    layers.splice(i, 1);
    sync();
    watchUnload();
  };
}

export function addGuard(guard: Guard): () => void {
  guards.push(guard);
  watchUnload();
  return () => {
    guards.splice(guards.indexOf(guard), 1);
    watchUnload();
  };
}

/** Whether the top guard inside this sheet has typing to lose. */
export const scopedDirty = (scope: object): boolean => !!guards.filter((g) => g.scope === scope).pop()?.dirty;

export const LEAVE = {
  pose: 'face-shock' as const,
  title: 'Leave without saving?',
  body: 'What you changed here goes away.',
  yes: 'Leave',
  no: 'Keep editing',
  danger: true,
};

/** True when nothing would be lost, or the person said to leave. Asks once at a time. */
async function mayLeave(): Promise<boolean> {
  if (!blocked()) return true;
  // A save that just finished may not have re-rendered its guard clean yet.
  await new Promise((r) => setTimeout(r, 0));
  if (!blocked()) return true;
  if (asking) return false;
  asking = true;
  try {
    return (await ask(LEAVE)) === 'yes';
  } finally {
    asking = false;
  }
}

function onPop(e: PopStateEvent) {
  const from = at;
  if (arrived) {
    e.stopImmediatePropagation();
    at = read();
    arrived();
    return;
  }
  const state = window.history.state;
  const to = read();
  at = to;
  // An entry that is not ours (a #hash): nothing to decide.
  if (typeof state?.rr !== 'number') return;
  const top = layers[layers.length - 1];
  const up: string | null = state.rrUp ? (upNext ?? state.rrUp) : null;
  const plan = popPlan(from, to, { layers: layers.length, topDirty: !!top?.dirty(), blocked: blocked(), confirmed, up });
  confirmed = false;
  if (plan !== 'pass') e.stopImmediatePropagation();

  if (plan === 'close-top') {
    while (layers.length > to.ov) layers.pop()!.close();
    watchUnload();
    if (to.ov > layers.length) sync();
  } else if (plan === 'ask-top') {
    void travel(from.n - to.n).then(() => top.close());
  } else if (plan === 'ask-leave') {
    void travel(from.n - to.n).then(async () => {
      if (!(await mayLeave())) return;
      await settled();
      confirmed = true;
      window.history.go(to.n - from.n);
    });
  } else if (plan === 'parent') {
    upNext = null;
    window.history.replaceState({ ...state, rrUp: 0 }, '');
    router?.replace(up!);
  } else {
    // The page changed under its sheets.
    if (plan === 'pass') layers.splice(0).forEach((l) => l.close(true));
    if (to.ov > layers.length) sync();
  }
}

/** Forward to `href`. From inside a sheet the sheet closes and its entry is replaced. */
export async function go(href: string, replace = false): Promise<void> {
  install();
  if (!(await mayLeave())) return;
  await settled();
  const depth = read().ov;
  const closing = layers.splice(0);
  let over = replace;
  if (depth) {
    const keep = replace ? 0 : 1;
    await travel(keep - depth);
    if (keep) {
      window.history.replaceState({ ...window.history.state, rrOv: 0 }, '');
      over = true;
    }
  }
  closing.forEach((l) => l.close(true));
  watchUnload();
  if (over) router?.replace(href);
  else router?.push(href);
}

/** The arrow: to `parent`, stepping back when that is where the person came from. */
export async function back(parent: string): Promise<void> {
  install();
  if (backing) return;
  backing = true;
  try {
    if (!(await mayLeave())) return;
    await settled();
    const depth = read().ov;
    const closing = layers.splice(0);
    await travel(-depth);
    closing.forEach((l) => l.close(true));
    const cold = !!window.history.state?.rrCopy;
    if (cold) upNext = parent;
    if (cold || backTarget(places, read().n, parent) === 'back') {
      confirmed = true;
      window.history.back();
    } else router?.replace(parent);
  } finally {
    // A second tap while the first is still moving would skip a page.
    window.setTimeout(() => { backing = false; }, 400);
  }
}
