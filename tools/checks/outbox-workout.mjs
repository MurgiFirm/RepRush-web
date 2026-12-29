/**
 * Drills for `lib/offline/workout.ts`, `lib/workout/working.ts` and `rest-store.ts` over the real
 * outbox and a pretend server that behaves like today's: `node tools/checks/outbox-workout.mjs`, a few seconds.
 * Optional arguments: another account.ts, core.ts, workout.ts and api/client.ts.
 * They cover the answers that go missing: a start without an id, a set un-ticked while it is being sent,
 * a gym's login page answering 200.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../frontend/${p}`, import.meta.url));
const [accountFile = at('src/lib/account.ts'), coreFile = at('src/lib/offline/core.ts'), workoutFile = at('src/lib/offline/workout.ts'),
  clientFile = at('src/lib/api/client.ts')] = process.argv.slice(2);
const ts = createRequire(process.env.TS_FROM ?? at('package.json'))('typescript');
const js = (file) => ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: 'ESNext', target: 'ES2020' } }).outputText;
const url = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const use = (code, map) => Object.entries(map).reduce((c, [from, to]) => c.replaceAll(`'${from}'`, JSON.stringify(to)), code);

const m = new Map();
globalThis.window = {
  localStorage: { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } },
  dispatchEvent() {}, addEventListener() {}, location: { reload() {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
m.set('reprush_token', `x.${Buffer.from('{"sub":7}').toString('base64url')}.y`);

const account = url(js(accountFile));
const core = url(use(js(coreFile), { '../account': account }));
globalThis.api = {};
globalThis.document = { hidden: false, addEventListener() {} };
const activeFile = url(use(js(at('src/lib/active-session.ts')), { './account': account }));
const plan = url(js(at('src/lib/workout/plan.ts')));
const workingCode = use(js(at('src/lib/workout/working.ts')), { '../account': account, '../offline/core': core, './plan': plan });
const working = url(workingCode);
const restStore = url(use(js(at('src/lib/workout/rest-store.ts')), {
  react: url('export const useSyncExternalStore = () => null;'),
  '../account': account,
  '../feedback': url(use(js(at('src/lib/feedback.ts')), { './account': account, './prefs-shape': url(js(at('src/lib/prefs-shape.ts'))) })),
  './rest': url(js(at('src/lib/workout/rest.ts'))),
}));
const W = await import(url(use(js(workoutFile), {
  '../account': account, './core': core,
  '../api': url('export const workoutsApi = globalThis.api'),
  '../active-session': activeFile,
  '../workout/working': working,
  '../workout/rest-store': restStore,
})));
const C = await import(core);
const Wk = await import(working);
const R = await import(restStore);
// What `lib/api/client.ts` makes of a 200: its real interceptor, over a pretend axios.
let received;
globalThis.axios = { create: () => ({ interceptors: { request: { use() {} }, response: { use: (ok) => { received = ok; } } } }) };
await import(url(use(js(clientFile), {
  axios: url('export default globalThis.axios'),
  '../account': url('export const account = () => null, canSend = () => true, expireToken = () => {}, getToken = () => null;'),
  '../active-session': url('export const getActiveSession = () => null;'),
})));
/** Every write is answered by a login page, as far as the app can tell from our own client. */
function wall() {
  const real = { ...globalThis.api };
  for (const name of ['startSession', 'logSet', 'deleteSet', 'completeSession', 'bin']) {
    globalThis.api[name] = async () => received({ config: { headers: { 'X-Idempotency-Key': 'k' } }, data: '<html>log in</html>' });
  }
  return () => Object.assign(globalThis.api, real);
}

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
/**
 * A server with one list of workouts, doing what today's does: its own ids, no `uid`, extra fields
 * dropped, one stored answer per key. `lose` says what the next start answers; `drop` names a call
 * whose next reply is lost after the work is done; `forgot` answers the next set with "had it already".
 */
function server({ startAnswers = [] } = {}) {
  const sessions = []; const keys = []; const answers = new Map(); const calls = []; let setId = 100; let sid = 0;
  const srv = { sessions, keys, calls, drop: null, forgot: null };
  const no = (status) => Object.assign(new Error('no'), { response: { status, data: { statusCode: status, message: 'gone' } } });
  const once = async (name, key, work) => {
    calls.push(name);
    if (key && answers.has(key)) return { data: answers.get(key) };
    const data = work();
    if (key) answers.set(key, data);
    if (srv.drop === name) { srv.drop = null; throw new Error('reply lost'); }
    return { data };
  };
  const find = (id) => sessions.find((s) => s.id === id);
  Object.assign(globalThis.api, {
    async startSession(workoutType, _p, _plan, key) {
      keys.push(key);
      const id = ++sid;
      const answer = startAnswers.shift();
      if (answer?.made !== false) sessions.push({ id, workoutType, startedAt: new Date().toISOString(), completedAt: null, sets: [] });
      return { data: answer ? answer.body : { id } };
    },
    async getSessions() { return { data: sessions }; },
    async getSession(id) { return { data: structuredClone(find(id) ?? null) }; },
    async logSet(id, p, key) {
      await pause(15);
      if (srv.forgot) {
        const had = srv.forgot; srv.forgot = null;
        if (had === 'has it') find(id).sets.push(row(++setId, p));
        return { data: { ok: true, duplicate: true } };
      }
      return once('logSet', key, () => { const made = row(++setId, p); find(id).sets.push(made); return made; });
    },
    async deleteSet(id, key) {
      return once('deleteSet', key, () => {
        const s = sessions.find((x) => x.sets.some((y) => y.id === id));
        if (!s) throw no(404);
        s.sets = s.sets.filter((x) => x.id !== id);
        return {};
      });
    },
    async completeSession(id, _finish, key) { return once('complete', key, () => { find(id).completedAt = new Date().toISOString(); return {}; }); },
    async bin(id, key) {
      return once('bin', key, () => {
        const at = sessions.findIndex((s) => s.id === id);
        if (at < 0) throw no(404);
        sessions.splice(at, 1);
        return {};
      });
    },
  });
  return srv;
}
const row = (id, p) => ({
  id, exerciseName: p.exerciseName, exerciseId: p.exerciseId, setNumber: p.setNumber, actualReps: p.actualReps,
  weightKg: p.weightKg, targetReps: p.targetReps, isWarmup: !!p.isWarmup, rpe: p.rpe, loggedAt: new Date().toISOString(),
});
/** A fresh server and no id map, so a drill cannot meet another's workout. */
const fresh = (options) => { m.delete('reprush_id_map_v1:7'); m.delete('reprush_session_cache_v1:7'); return server(options); };
const signal = (on) => { globalThis.navigator.onLine = on; };
const done = (uid, n, weightKg = 100) => ({ uid, exerciseName: 'Squat', exerciseId: 'sq', setNumber: n, actualReps: 5, weightKg });
const weights = (s) => s.sets.map((x) => `${x.setNumber}:${x.weightKg}`).sort();
const set = (n) => ({ exerciseName: 'Squat', exerciseId: 'sq', setNumber: n, actualReps: 5, weightKg: 100 });
const drill = async (name, run) => {
  try { await run(); } catch (e) { console.log(`FAIL ${name}`); throw e; }
  assert.equal(C.pendingCount(), 0);
  console.log(`ok   ${name}`);
};
const replayed = { ok: true, duplicate: true };

await drill('a start answered without an id finds the workout it made, and the sets follow', async () => {
  const s = server({ startAnswers: [{ body: replayed }] });
  const temp = W.queueStartSession('Leg day'); W.queueLogSet(temp, set(1)); W.queueLogSet(temp, set(2));
  await C.flushOutbox();
  assert.deepEqual([s.sessions.length, s.sessions[0].sets.length, C.resolveSessionId(temp)], [1, 2, 1]);
});
await drill('the server never got that far: it starts under a new key', async () => {
  const s = server({ startAnswers: [{ made: false, body: replayed }] });
  m.delete('reprush_id_map_v1:7');
  W.queueLogSet(W.queueStartSession('Push day'), set(1));
  await C.flushOutbox();
  assert.deepEqual([s.sessions.length, s.sessions[0].sets.length, new Set(s.keys).size], [1, 1, 2]);
});
await drill('no answer to the lookup: nothing is mapped, everything waits, the next try works', async () => {
  const s = server({ startAnswers: [{ made: false, body: replayed }] });
  m.delete('reprush_id_map_v1:7');
  const list = globalThis.api.getSessions; globalThis.api.getSessions = async () => { throw new Error('offline'); };
  const temp = W.queueStartSession('Pull day'); W.queueLogSet(temp, set(1));
  await C.flushOutbox();
  assert.deepEqual([C.pendingCount(), C.resolveSessionId(temp)], [2, temp]);
  globalThis.api.getSessions = list;
  await C.flushOutbox();
  assert.equal(s.sessions[0].sets.length, 1);
});
await drill('un-ticked while it is being sent: gone from the screen at once, and from the server', async () => {
  const s = server(); m.delete('reprush_id_map_v1:7');
  const temp = W.queueStartSession('Arms'); await C.flushOutbox();
  const id = C.resolveSessionId(temp);
  W.queueLogSet(id, set(1)); W.queueLogSet(id, set(2));
  const flush = C.flushOutbox(); await pause(5);
  W.queueDeleteSet(id, W.materializeSets(id)[0]);
  assert.deepEqual(W.materializeSets(id).map((x) => x.setNumber), [2]);
  await flush;
  assert.deepEqual([s.sessions[0].sets.map((x) => x.setNumber), W.materializeSets(id).map((x) => x.setNumber)], [[2], [2]]);
});
await drill('un-ticked before it was sent: the server never hears of it', async () => {
  const s = server(); m.delete('reprush_id_map_v1:7');
  const temp = W.queueStartSession('Core'); const id = temp;
  W.queueLogSet(id, set(1)); W.queueDeleteSet(id, W.materializeSets(id)[0]);
  assert.equal(C.pendingCount(), 1);
  await C.flushOutbox();
  assert.equal(s.sessions[0].sets.length, 0);
});
await drill('a login page answers 200 to everything: start, sets and finish all wait', async () => {
  const s = server(); m.delete('reprush_id_map_v1:7');
  const down = wall();
  const temp = W.queueStartSession('Back'); W.queueLogSet(temp, set(1)); W.queueLogSet(temp, set(2)); W.queueCompleteSession(temp);
  await C.flushOutbox();
  assert.deepEqual([C.pendingCount(), s.sessions.length, W.materializeSets(temp).length], [4, 0, 2]);
  down(); await C.flushOutbox();
  assert.deepEqual([s.sessions.length, s.sessions[0].sets.length, !!s.sessions[0].completedAt], [1, 2, true]);
});
await drill('another server\'s JSON is not a saved set, and a page read as a workout wipes nothing', async () => {
  const s = server(); m.delete('reprush_id_map_v1:7');
  const temp = W.queueStartSession('Chest'); W.queueLogSet(temp, set(1)); await C.flushOutbox();
  const id = C.resolveSessionId(temp);
  const logSet = globalThis.api.logSet; globalThis.api.logSet = async () => ({ data: { message: 'please log in' } });
  W.queueLogSet(id, set(2)); await C.flushOutbox();
  assert.deepEqual([C.pendingCount(), W.materializeSets(id).length], [1, 2]);
  W.cacheSession(id, '<html>log in</html>');
  assert.equal(W.materializeSets(id).length, 2);
  globalThis.api.logSet = logSet; await C.flushOutbox();
  assert.equal(s.sessions[0].sets.length, 2);
});
await drill('no signal: edits, an undo, a removal and two finishes make one workout with the right sets', async () => {
  const s = fresh(); signal(false);
  const temp = W.queueStartSession('Leg day', undefined, { title: 'Leg day', exercises: [] });
  W.queuePutSet(temp, done('a', 1)); W.queuePutSet(temp, done('b', 2)); W.queuePutSet(temp, done('c', 3));
  W.queuePutSet(temp, done('b', 2, 101)); W.queuePutSet(temp, done('b', 2, 102));
  W.queueRemoveSet(temp, 'a'); W.queuePutSet(temp, done('a', 1));
  W.queueRemoveSet(temp, 'c');
  assert.deepEqual(W.materializeSets(temp).map((x) => [x.uid, x.weightKg, x.state]), [['b', 102, 'waiting'], ['a', 100, 'waiting']]);
  assert.equal(C.pendingCount(), 3);
  assert.deepEqual([W.queueCompleteSession(temp), W.queueCompleteSession(temp)], [true, false]);
  assert.equal(Wk.loadWorking(temp), null);
  signal(true); await C.flushOutbox();
  assert.deepEqual([s.sessions.length, weights(s.sessions[0]), s.calls.filter((c) => c === 'complete').length], [1, ['1:100', '2:102'], 1]);
});
for (const lost of ['logSet', 'deleteSet']) {
  await drill(`a saved set is edited and the reply to the ${lost} is lost: one set, the new numbers`, async () => {
    const s = fresh();
    const temp = W.queueStartSession('Legs'); W.queuePutSet(temp, done('a', 1)); await C.flushOutbox();
    const id = C.resolveSessionId(temp);
    s.drop = lost; W.queuePutSet(id, done('a', 1, 110)); await C.flushOutbox();
    assert.equal(C.pendingCount(), 1);
    assert.deepEqual(W.materializeSets(id).map((x) => [x.uid, x.weightKg]), [['a', 110]]);
    await C.flushOutbox();
    assert.deepEqual(weights(s.sessions[0]), ['1:110']);
    assert.deepEqual(W.materializeSets(id).map((x) => [x.uid, x.weightKg, x.state]), [['a', 110, 'saved']]);
  });
}
await drill('a set of a workout this phone never cached is edited, then removed', async () => {
  const s = fresh();
  s.sessions.push({ id: 9, workoutType: 'Old', startedAt: new Date().toISOString(), completedAt: 'then', sets: [row(50, done('x', 1)), row(51, done('y', 2))] });
  W.queuePutSet(9, done('srv-50', 1, 80)); W.queueRemoveSet(9, 'srv-51'); await C.flushOutbox();
  assert.deepEqual(weights(s.sessions[0]), ['1:80']);
});
for (const had of ['has it', 'does not']) {
  await drill(`"had it already" with no number, and the server ${had}: one set`, async () => {
    const s = fresh();
    const temp = W.queueStartSession('Legs'); await C.flushOutbox();
    s.forgot = had; W.queuePutSet(temp, done('a', 1)); await C.flushOutbox();
    assert.deepEqual(weights(s.sessions[0]), ['1:100']);
    assert.equal(W.materializeSets(temp).length, 1);
  });
}
await drill('two tabs change the working copy: both changes are there', async () => {
  fresh();
  const other = await import(url(`${workingCode}\n// second tab`));
  Wk.openWorking(5, null); other.loadWorking(5);
  Wk.change(5, (c) => ({ ...c, notes: 'left knee' }));
  other.change(5, (c) => ({ ...c, tab: 'b' }));
  const copy = Wk.loadWorking(5);
  assert.deepEqual([copy.notes, copy.tab], ['left knee', 'b']);
  Wk.dropWorking(5);
});
await drill('the temporary id becomes real with a working copy open', async () => {
  fresh(); signal(false);
  const temp = W.queueStartSession('Legs', undefined, { title: 'Legs', exercises: [{ name: 'Squat', sets: [{}] }] });
  Wk.change(temp, (c) => ({ ...c, notes: 'warm' }));
  signal(true); await C.flushOutbox();
  const real = C.resolveSessionId(temp);
  assert.ok(real > 0);
  assert.deepEqual([Wk.loadWorking(temp).notes, Wk.loadWorking(real).notes, Wk.loadWorking(real).sessionId], ['warm', 'warm', real]);
  W.queueCompleteSession(real); await C.flushOutbox();
});
await drill('a queue written by the old page drains', async () => {
  const s = fresh();
  const temp = W.queueStartSession('Legs'); await C.flushOutbox();
  const id = C.resolveSessionId(temp);
  const old = (localId, n) => C.enqueue({ id: C.uid(), kind: 'logSet', sessionId: id, localId, payload: { exerciseName: 'Squat', setNumber: n, actualReps: 5, weightKg: 100 } });
  old('k1', 1); old('k2', 2); await C.flushOutbox();
  C.enqueue({ id: C.uid(), kind: 'deleteSet', sessionId: id, setId: s.sessions[0].sets[0].id });
  await C.flushOutbox();
  assert.deepEqual(weights(s.sessions[0]), ['2:100']);
});
await drill('binned before the start was sent: nothing is sent', async () => {
  const s = fresh(); signal(false);
  const temp = W.queueStartSession('Legs'); W.queuePutSet(temp, done('a', 1)); W.queueBinSession(temp);
  assert.deepEqual([C.pendingCount(), W.getCachedSession(temp), Wk.loadWorking(temp)], [0, null, null]);
  signal(true); await C.flushOutbox();
  assert.deepEqual([s.sessions.length, s.calls.length], [0, 0]);
});
await drill('binned after: one delete, also when it is already gone', async () => {
  const s = fresh();
  const temp = W.queueStartSession('Legs'); W.queuePutSet(temp, done('a', 1)); await C.flushOutbox();
  const id = C.resolveSessionId(temp);
  W.queueBinSession(id); await C.flushOutbox();
  assert.deepEqual([s.sessions.length, s.calls.filter((c) => c === 'bin').length, W.getCachedSession(id)], [0, 1, null]);
  W.queueBinSession(id); await C.flushOutbox();
  assert.equal(C.getRefused().length, 0);
});
await drill('the phone is full at the finish: the working copy stays', async () => {
  fresh();
  const temp = W.queueStartSession('Legs'); await C.flushOutbox();
  const id = C.resolveSessionId(temp);
  const room = window.localStorage.setItem;
  window.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  signal(false);
  assert.equal(W.queueCompleteSession(id), true);
  assert.equal(C.syncState().full, true);
  assert.ok(Wk.loadWorking(id));
  assert.equal(W.getCachedSession(id).completedAt, null);
  assert.equal(W.queueCompleteSession(id), false);
  window.localStorage.setItem = room;
  signal(true); await C.flushOutbox();
  assert.equal(C.syncState().full, false);
});
await drill('a rest keeps its length when the clock is moved, and rings once', async () => {
  let rang = 0; globalThis.navigator.vibrate = () => { rang++; };
  const real = Date.now;
  R.startRest(90, 1, 'a');
  for (const hours of [-1, 1]) {
    Date.now = () => real() + hours * 3_600_000;
    const view = R.restNow();
    assert.ok(view.left > 85 && view.left <= view.total, `left ${view.left} after ${hours} h`);
  }
  Date.now = real;
  R.restNow();
  R.endRestOf('b'); assert.equal(R.restNow().total, 90);
  R.addRest(5000); assert.equal(R.restNow().total, 3600);
  R.endRest(); assert.equal(R.restNow().total, 0);
  R.startRest(0, 1, 'a'); assert.equal(R.restNow().total, 0);
  R.startRest(1, 1, 'a'); await pause(1400);
  assert.deepEqual([R.restNow().over, R.restNow().left, rang], [true, 0, 1]);
  R.endRest();
});
console.log('outbox workout ok');
