/**
 * Drills for the outbox engine: `node tools/checks/outbox-core.mjs`, about a second, no server.
 * Optional arguments: another account.ts, core.ts and api/client.ts.
 *
 * Each tab is its own copy of `account.ts` and `offline/core.ts` over one shared
 * storage. The drills are the ways the old engine lost sets: a login that ran
 * out, a queue that changed while a request was out, two tabs, a full phone.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../frontend/${p}`, import.meta.url));
const [accountFile = at('src/lib/account.ts'), coreFile = at('src/lib/offline/core.ts'), clientFile = at('src/lib/api/client.ts')] = process.argv.slice(2);
const ts = createRequire(process.env.TS_FROM ?? at('package.json'))('typescript');
const js = (file) => ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: 'ESNext', target: 'ES2020' } }).outputText;
const url = (code) => `data:text/javascript,${encodeURIComponent(code)}`;

// ── a phone ──
let cap = Infinity;
const m = new Map();
const size = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
const store = {
  get length() { return m.size; },
  key: (i) => [...m.keys()][i] ?? null,
  getItem: (k) => m.get(k) ?? null,
  removeItem: (k) => { m.delete(k); },
  setItem(k, v) {
    const old = m.get(k);
    m.set(k, String(v));
    if (size() <= cap) return;
    if (old === undefined) m.delete(k); else m.set(k, old);
    throw new Error('QuotaExceededError');
  },
};
globalThis.window = { localStorage: store, dispatchEvent() {}, addEventListener() {}, location: { reload() {} } };
const held = new Set();
const locks = { async request(name, _o, run) { if (held.has(name)) return run(null); held.add(name); try { return await run({}); } finally { held.delete(name); } } };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, locks }, configurable: true });
console.warn = () => {};

const token = (id) => `x.${Buffer.from(JSON.stringify({ sub: id })).toString('base64url')}.y`;
let tabs = 0;
/** One browser tab. */
async function open() {
  const accountUrl = url(`${js(accountFile)}\n//${++tabs}`);
  const T = { ...(await import(accountUrl)) };
  return Object.assign(T, await import(url(js(coreFile).replace("'../account'", JSON.stringify(accountUrl)))));
}
const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
const no = (status, message = 'x') => Object.assign(new Error('http'), { response: { status, data: { statusCode: status, message } } });

// What `lib/api/client.ts` makes of a 200: its real interceptor, over a pretend axios.
let received;
globalThis.axios = { create: () => ({ interceptors: { request: { use() {} }, response: { use: (ok) => { received = ok; } } } }) };
await import(url(js(clientFile)
  .replace("'axios'", JSON.stringify(url('export default globalThis.axios')))
  .replace("'../account'", JSON.stringify(url('export const account = () => null, canSend = () => true, expireToken = () => {}, getToken = () => null;')))
  .replace("'../active-session'", JSON.stringify(url('export const getActiveSession = () => null;')))));
const replyTo = (data, headers = { 'X-Idempotency-Key': 'k' }) => received({ config: { headers }, data });

// ── drills ──
m.set('reprush_token', token(7));
const [A, B] = [await open(), await open()];
let answer = async () => {};
const sent = [];
for (const T of [A, B]) T.registerOp('set', { async send(op) { await answer(op); sent.push(op.v); }, settled: (s) => s === 404 });
const put = (T, v) => T.enqueue({ id: T.uid(), kind: 'set', v });
const waiting = (T = A) => T.getQueue().map((o) => o.v);
const drill = async (name, run) => {
  try { await run(); } catch (e) { console.log(`FAIL ${name}`); throw e; }
  cap = Infinity; navigator.locks = locks; answer = async () => {};
  if (!A.canSend()) A.setToken(token(7));
  await A.flushOutbox(); m.clear(); A.setToken(token(7)); sent.length = 0;
  console.log(`ok   ${name}`);
};

await drill('an old one-array queue is split up, in order, ahead of new writes', () => {
  m.set('reprush_outbox_v1:7', JSON.stringify([{ id: 'z', kind: 'set', v: 1 }, { id: 'a', kind: 'set', v: 2 }]));
  put(A, 3);
  assert.deepEqual(waiting(), [1, 2, 3]);
  assert(!m.has('reprush_outbox_v1:7'));
});
for (const status of [401, 408, 409, 425, 429, 500, 503]) {
  await drill(`${status} keeps the set and everything behind it`, async () => {
    put(A, 1); put(A, 2);
    answer = async () => { throw no(status); };
    await A.flushOutbox();
    assert.deepEqual(waiting(), [1, 2]);
    assert.equal(A.syncState().refused, 0);
  });
}
await drill('no login: nothing is sent, everything waits, the page can say so', async () => {
  put(A, 1); A.expireToken(); put(A, 2);
  await A.flushOutbox();
  assert.deepEqual([sent.length, waiting().length, A.syncState().needsLogin], [0, 2, true]);
  A.setToken(token(7)); await A.flushOutbox();
  assert.deepEqual([sent, A.syncState().needsLogin], [[1, 2], false]);
});
await drill('login runs out half way: the rest waits', async () => {
  [1, 2, 3].forEach((v) => put(A, v));
  answer = async (op) => { if (op.v === 2) { A.expireToken(); throw no(401); } };
  await A.flushOutbox();
  assert.deepEqual([sent, waiting()], [[1], [2, 3]]);
});
await drill('a 403 page that is not our server means nothing', async () => {
  put(A, 1);
  answer = async () => { throw Object.assign(new Error('http'), { response: { status: 403, data: '<html>' } }); };
  await A.flushOutbox();
  assert.deepEqual(waiting(), [1]);
});
await drill('a login page that answers 200 is not our server: everything waits', async () => {
  put(A, 1); put(A, 2);
  answer = async () => replyTo('<html>Welcome to GymFi, please log in</html>');
  await A.flushOutbox();
  assert.deepEqual([sent, waiting(), A.syncState().refused], [[], [1, 2], 0]);
  answer = async () => replyTo({ id: 5 });
  await A.flushOutbox();
  assert.deepEqual(sent, [1, 2]);
  assert.equal(replyTo('<html>', {}).data, '<html>'); // a read is not this rule's business
});
await drill('a refused set is listed with its reason, holds up nothing, and can be tried again', async () => {
  put(A, 'bad'); put(A, 'good');
  answer = async (op) => { if (op.v === 'bad') throw no(400, '500 reps is the most'); };
  await A.flushOutbox();
  assert.deepEqual(sent, ['good']);
  assert.equal(B.getRefused()[0].reason, '500 reps is the most');
  answer = async () => {};
  A.retryRefused(); await A.flushOutbox();
  assert.deepEqual([sent, A.syncState().refused], [['good', 'bad'], 0]);
});
await drill('deleting what is already gone is done, not refused', async () => {
  put(A, 1); answer = async () => { throw no(404); };
  await A.flushOutbox();
  assert.deepEqual([A.pendingCount(), A.syncState().refused], [0, 0]);
});
await drill('one write that always crashes the server steps aside after 10 tries and an hour', async () => {
  A.enqueue({ id: 'c', kind: 'set', v: 'crash', tries: 9, firstTry: Date.now() - 3_700_000 }); put(A, 2);
  answer = async (op) => { if (op.v === 'crash') throw no(500); };
  await A.flushOutbox();
  assert.deepEqual([sent, A.syncState().refused], [[2], 1]);
});
await drill('the set in flight is un-ticked and another ticked: the right ones leave', async () => {
  [1, 2, 3].forEach((v) => put(A, v));
  answer = () => pause(20);
  const flush = A.flushOutbox();
  await pause(5);
  assert.equal(A.getQueue()[0].tries, 1); // "the server may have it", so a delete must be sent too
  A.removeOps((op) => op.v === 1); put(A, 4);
  await flush;
  assert.deepEqual([sent, waiting()], [[1, 2, 3, 4], []]);
});
await drill('a second flush waits for the first', async () => {
  put(A, 1); answer = () => pause(20);
  void A.flushOutbox(); await A.flushOutbox();
  assert.deepEqual(sent, [1]);
});
for (const has of [true, false]) {
  await drill(`two tabs flush and add at once, ${has ? 'with' : 'without'} Web Locks`, async () => {
    if (!has) navigator.locks = undefined;
    put(A, 1); put(A, 2); answer = () => pause(10);
    const both = [A.flushOutbox(), B.flushOutbox()];
    await pause(3); put(B, 3); put(A, 4);
    await Promise.all(both); await A.flushOutbox();
    assert.deepEqual([...new Set(sent)].sort(), [1, 2, 3, 4]);
    if (has) assert.equal(sent.length, 4);
    assert.equal(B.pendingCount(), 0);
  });
}
await drill('logging out with something unsent keeps it for its owner', () => {
  put(A, 1); A.leaveAccount(); A.setToken(token(7));
  assert.deepEqual(waiting(), [1]);
});
await drill('someone else logs in during a send: the write stays with its owner', async () => {
  put(A, 1); answer = async () => { A.setToken(token(9)); };
  await A.flushOutbox();
  assert.deepEqual(waiting(), []);
  A.setToken(token(7));
  assert.deepEqual(waiting(), [1]);
});
await drill('full phone: throws away what can go, then says no, and still sends', async () => {
  A.onFull(() => m.delete('junk')); m.set('junk', 'x'.repeat(500));
  cap = size() + 20;
  assert.equal(put(A, 1), true);
  cap = size();
  assert.equal(put(A, 2), false);
  assert.deepEqual([waiting(), A.syncState().full], [[1, 2], true]);
  await A.flushOutbox();
  assert.deepEqual([sent, A.syncState().full], [[1, 2], false]);
});
await drill('full phone: stored as soon as there is room', async () => {
  put(A, 1); cap = size(); put(A, 2); cap = Infinity;
  answer = async () => { throw no(503); };
  await A.flushOutbox();
  assert.deepEqual([A.syncState().full, waiting(B)], [false, [1, 2]]);
});
console.log('outbox ok');
