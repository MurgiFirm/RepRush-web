/**
 * Drills for `lib/offline/workout.ts` over the real outbox and a pretend server:
 * `node tools/checks/outbox-workout.mjs`, under a second.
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
const W = await import(url(use(js(workoutFile), {
  '../account': account, './core': core,
  '../api': url('export const workoutsApi = globalThis.api'),
  '../active-session': url('export const remapActiveSession = () => {}; export const setActiveSession = () => {}'),
})));
const C = await import(core);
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
  for (const name of ['startSession', 'logSet', 'deleteSet', 'completeSession']) {
    globalThis.api[name] = async () => received({ config: { headers: { 'X-Idempotency-Key': 'k' } }, data: '<html>log in</html>' });
  }
  return () => Object.assign(globalThis.api, real);
}

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** A server with one list of workouts. `lose` says what the next start answers. */
function server({ startAnswers = [] } = {}) {
  const sessions = []; const keys = []; let setId = 100;
  Object.assign(globalThis.api, {
    async startSession(workoutType, _p, _plan, key) {
      keys.push(key);
      const id = sessions.length + 1;
      const answer = startAnswers.shift();
      if (answer?.made !== false) sessions.push({ id, workoutType, startedAt: new Date().toISOString(), completedAt: null, sets: [] });
      return { data: answer ? answer.body : { id } };
    },
    async getSessions() { return { data: sessions }; },
    async getSession(id) { return { data: sessions.find((s) => s.id === id) }; },
    async logSet(id, payload) { await pause(15); const set = { id: ++setId, ...payload }; sessions.find((s) => s.id === id).sets.push(set); return { data: set }; },
    async deleteSet(id) { sessions.forEach((s) => { s.sets = s.sets.filter((x) => x.id !== id); }); return { data: {} }; },
    async completeSession(id) { sessions.find((s) => s.id === id).completedAt = 'now'; return { data: {} }; },
  });
  return { sessions, keys };
}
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
  assert.deepEqual([s.sessions.length, s.sessions[0].sets.length, s.sessions[0].completedAt], [1, 2, 'now']);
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
console.log('outbox workout ok');
