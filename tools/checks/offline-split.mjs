/**
 * Proves the `lib/offline/` folder behaves like the single file it replaced.
 * `node tools/checks/offline-split.mjs`
 *
 * Both are transpiled and run in their own sandbox with the same fake storage,
 * clock, random numbers and server, then compared on every API call (with the
 * storage at that moment), the stored strings and `materializeSets`.
 *
 * Load-bearing: `fixtures/offline-old.ts` is the pre-split file, frozen. Real
 * phones hold queues it wrote. A deliberate behaviour change to the outbox means
 * this comparison no longer applies: retire the scenario, do not edit the fixture.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const lib = resolve(here, '../../frontend/src/lib');
const ts = createRequire(join(lib, '../../package.json'))('typescript');
const OLD = join(here, 'fixtures/offline-old.ts');
const NEW = join(lib, 'offline/index.ts');

/** One browser tab: its own module instances over the given storage and server. */
function boot(entry, { store, server }) {
  const listeners = {};
  const on = (name, fn) => (listeners[name] ??= []).push(fn);
  const world = { log: server.log, listeners, notified: 0, navigator: { onLine: true } };
  const context = vm.createContext({
    navigator: world.navigator,
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    window: { addEventListener: on, dispatchEvent: () => true, setInterval: (fn) => on('interval', fn) },
    document: { hidden: false, addEventListener: on },
    Event: class {},
    console: { warn: (...a) => server.log.push(['warn', ...a]) },
  });
  vm.runInContext(`{
    let seed = 7;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const Real = Date, NOW = 1790000000000;
    Date = class extends Real {
      constructor(...a) { super(...(a.length ? a : [NOW])); }
      static now() { return NOW; }
    };
  }`, context);

  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText;
    const require = (spec) => {
      if (/^\.\.?\/api$/.test(spec)) return server.api;
      if (/^\.\.?\/active-session$/.test(spec)) return load(join(lib, 'active-session.ts'));
      const base = resolve(dirname(file), spec);
      const found = [`${base}.ts`, join(base, 'index.ts')].find(existsSync);
      if (!found) throw new Error(`unexpected import ${spec} in ${file}`);
      return load(found);
    };
    vm.runInContext(`(function (require, module, exports) {${js}\n})`, context)(require, module, module.exports);
    return module.exports;
  };

  world.m = load(entry);
  world.m.subscribe(() => world.notified++);
  return world;
}

/** A recording fake server. `fail` maps "the Nth call of a method" to a status, or 0 for no network. */
function makeServer(store) {
  const log = [], sessions = {}, counts = {}, fail = new Map();
  let nextSession = 100, nextSet = 500;
  const call = (name, effect) => async (...args) => {
    await null;
    counts[name] = (counts[name] ?? 0) + 1;
    log.push([name, JSON.stringify(args), JSON.stringify([...store])]);
    const status = fail.get(`${name}#${counts[name]}`);
    if (status !== undefined) throw status ? { response: { status } } : new Error('network');
    return { data: effect?.(...args) ?? {} };
  };
  const api = {
    workoutsApi: {
      startSession: call('startSession', (workoutType, workoutPlanId, plan) => {
        const id = nextSession++;
        sessions[id] = { id, workoutType, workoutPlanId, plan: plan && JSON.stringify(plan), sets: [] };
        return { id };
      }),
      logSet: call('logSet', (sid, payload) => { sessions[sid]?.sets.push({ id: nextSet++, ...payload }); }),
      deleteSet: call('deleteSet', (setId) => {
        for (const s of Object.values(sessions)) s.sets = s.sets.filter((x) => x.id !== setId);
      }),
      completeSession: call('completeSession', (sid) => { if (sessions[sid]) sessions[sid].completedAt = 'done'; }),
      getSession: call('getSession', (sid) => sessions[sid] && structuredClone(sessions[sid])),
    },
    socialApi: { react: call('react') },
    gameApi: { claim: call('claim') },
    bodyWeightApi: { log: call('bodyWeight') },
  };
  return { api, log, fail };
}

const set = (n, extra) => ({ exerciseName: 'Bench Press', exerciseId: 'bench', setNumber: n, actualReps: 8, weightKg: 60, ...extra });

/** Record everything observable right now. */
function snap(t, w, sid, label, value) {
  t.push([label, JSON.stringify({
    value,
    stored: [...t.store],
    pending: w.m.pendingCount(),
    resolved: w.m.resolveSessionId(sid),
    sets: w.m.materializeSets(sid),
    after: w.m.materializeSets(w.m.resolveSessionId(sid)),
    cached: w.m.getCachedSession(w.m.resolveSessionId(sid)),
    plan: w.m.getSessionPlan(sid),
    notified: w.notified,
  })]);
}

/** A whole workout: start, two sets, delete the first once synced, complete. */
async function workout(t, w, offline) {
  w.navigator.onLine = !offline;
  const sid = w.m.queueStartSession('Push', 3, { exercises: ['bench'] }, 9);
  w.m.setSessionNotes(sid, 'felt good');
  w.m.queueLogSet(sid, set(1, { targetReps: 8, isWarmup: true }));
  w.m.queueLogSet(sid, set(2, { rpe: 8 }));
  snap(t, w, sid, 'queued');
  snap(t, w, sid, 'flush', await w.m.flushOutbox());
  const live = w.m.resolveSessionId(sid);
  const first = w.m.materializeSets(live)[0];
  w.m.queueDeleteSet(live, first);
  snap(t, w, sid, 'deleted');
  w.m.queueCompleteSession(live, { caption: 'done', privacy: 'friends' });
  snap(t, w, sid, 'completed');
  w.navigator.onLine = true;
  snap(t, w, sid, 'flush', await w.m.flushOutbox());
}

const scenarios = {
  'start, log, delete, complete online': (t, w) => workout(t, w, false),
  'the same started offline then flushed': (t, w) => workout(t, w, true),
  async 'delete of an unsent set'(t, w) {
    const sid = w.m.queueStartSession('Pull');
    const localId = w.m.queueLogSet(sid, set(1));
    w.m.queueLogSet(sid, set(2));
    w.m.queueDeleteSet(sid, { ...w.m.materializeSets(sid).find((s) => s.localId === localId) });
    snap(t, w, sid, 'deleted');
    snap(t, w, sid, 'flush', await w.m.flushOutbox());
  },
  async '4xx in the middle'(t, w, server) {
    server.fail.set('logSet#2', 422);
    const sid = w.m.queueStartSession('Legs');
    [1, 2, 3].forEach((n) => w.m.queueLogSet(sid, set(n)));
    snap(t, w, sid, 'flush', await w.m.flushOutbox());
  },
  async 'network failure in the middle then retry'(t, w, server) {
    server.fail.set('logSet#2', 0);
    server.fail.set('getSession#1', 0); // the refresh may fail quietly
    const sid = w.m.queueStartSession('Legs', undefined, { a: 1 });
    [1, 2, 3].forEach((n) => w.m.queueLogSet(sid, set(n)));
    w.m.queueCompleteSession(sid);
    snap(t, w, sid, 'flush', await w.m.flushOutbox());
    snap(t, w, sid, 'retry', await w.m.flushOutbox());
  },
  async 'two sessions, refreshed once each'(t, w) {
    const a = w.m.queueStartSession('A');
    w.m.queueLogSet(a, set(1));
    w.m.queueLogSet(77, set(1));
    w.m.queueLogSet(a, set(2));
    snap(t, w, a, 'flush', await w.m.flushOutbox());
  },
  async 'reaction replaced'(t, w) {
    w.m.queueReaction(4, 'fire');
    w.m.queueReaction(5, 'clap');
    w.m.queueReaction(4, null);
    snap(t, w, 4, 'queued');
    snap(t, w, 4, 'flush', await w.m.flushOutbox());
  },
  async 'duplicate claim'(t, w) {
    w.m.queueClaim('daily');
    w.m.queueClaim('daily');
    w.m.queueClaim('weekly');
    snap(t, w, 1, 'queued');
    snap(t, w, 1, 'flush', await w.m.flushOutbox());
  },
  async bodyweight(t, w) {
    w.m.queueBodyWeight(81.5);
    w.m.queueBodyWeight(82, '2026-01-02');
    snap(t, w, 1, 'queued');
    snap(t, w, 1, 'flush', await w.m.flushOutbox());
  },
  async 'two flushes at once'(t, w) {
    const sid = w.m.queueStartSession('Push');
    w.m.queueLogSet(sid, set(1));
    snap(t, w, sid, 'both', await Promise.all([w.m.flushOutbox(), w.m.flushOutbox()]));
  },
  async 'auto sync: load, online, visible, timer'(t, w) {
    w.navigator.onLine = false;
    w.m.queueClaim('a');
    w.m.startAutoSync();
    w.m.startAutoSync();
    w.navigator.onLine = true;
    for (const name of ['online', 'visibilitychange', 'interval']) {
      w.m.queueClaim(name);
      w.listeners[name].forEach((fn) => fn());
      await new Promise((r) => setImmediate(r));
      snap(t, w, 1, name, w.listeners[name].length);
    }
  },
  // The real upgrade: a phone holds an unsent workout written by the old file.
  async 'queue written by the old file, sent after the upgrade'(t, w, server, reload) {
    w.navigator.onLine = false;
    const sid = w.m.queueStartSession('Push', 1, { p: 1 }, 2);
    w.m.queueLogSet(sid, set(1));
    w.m.queueReaction(4, 'fire');
    w.m.queueClaim('daily');
    w.m.queueBodyWeight(80);
    w.m.queueCompleteSession(sid, { notes: 'x' });
    const next = reload();
    snap(t, next, sid, 'flush', await next.m.flushOutbox());
  },
};

async function run(name, entry, upgradeTo = entry) {
  const store = new Map(), t = [];
  t.store = store;
  const server = makeServer(store);
  const w = boot(entry, { store, server });
  await scenarios[name](t, w, server, () => boot(upgradeTo, { store, server }));
  return [...t, ...server.log];
}

let failed = 0;
const report = (ok, name, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail}`);
  if (!ok) failed++;
};

for (const name of Object.keys(scenarios)) {
  const [a, b] = [await run(name, OLD), await run(name, NEW)];
  const upgraded = name.startsWith('queue written') ? await run(name, OLD, NEW) : b;
  const bad = [b, upgraded].map((x) => {
    const i = Array.from({ length: Math.max(a.length, x.length) }, (_, k) => k)
      .find((k) => JSON.stringify(a[k]) !== JSON.stringify(x[k]));
    return i === undefined ? '' : `\n  step ${i}\n  old ${JSON.stringify(a[i])}\n  new ${JSON.stringify(x[i])}`;
  }).find(Boolean);
  report(!bad && a.length > 1, name, bad);
}

// New only: an op kind this build does not know is kept, and blocks what is behind it.
{
  const store = new Map(), server = makeServer(store), w = boot(NEW, { store, server });
  const sid = w.m.queueStartSession('Push');
  w.m.queueLogSet(sid, set(1));
  const queue = JSON.parse(store.get('reprush_outbox_v1'));
  const future = [{ id: 'x', kind: 'fromTheFuture', n: 1 }, { id: 'y', kind: 'toString' }, { id: 'z', kind: 'claim', rewardKey: 'k' }];
  store.set('reprush_outbox_v1', JSON.stringify([...queue, ...future]));
  const results = [await w.m.flushOutbox(), await w.m.flushOutbox()];
  const got = JSON.stringify({
    results,
    queue: JSON.parse(store.get('reprush_outbox_v1')),
    calls: server.log.filter(([n]) => n !== 'warn').map(([n]) => n),
    synced: w.m.materializeSets(w.m.resolveSessionId(sid)).length,
  });
  const want = JSON.stringify({
    results: [{ synced: 2, failed: 3 }, { synced: 0, failed: 3 }],
    queue: future,
    calls: ['startSession', 'logSet', 'getSession'],
    synced: 1,
  });
  report(got === want, 'unknown op kind is kept', got === want ? '' : `\n  want ${want}\n  got  ${got}`);
}

console.log(failed ? `${failed} FAILED` : 'ALL MATCH');
process.exit(failed ? 1 : 0);
