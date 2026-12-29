/**
 * Drill for `frontend/worker/workout-pages.js`: the workout pages without signal.
 * `node tools/checks/offline-pages.mjs [workout-pages.js]`, under a second, no server.
 *
 * Why it exists: a workout could not be started or finished offline, because the page's address
 * holds the workout's number and no saved copy matched it. This runs the real worker file in a
 * pretend service worker. It cannot tell whether Next still accepts the answers: that takes the
 * browser with its signal off.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = process.argv[2] ?? fileURLToPath(new URL('../../frontend/worker/workout-pages.js', import.meta.url));
const shelves = new Map();
const open = async (name) => {
  if (!shelves.has(name)) shelves.set(name, new Map());
  const s = shelves.get(name);
  return {
    put: async (key, res) => { s.set(key, { body: await res.text(), headers: [...res.headers] }); },
    keys: async () => [...s.keys()],
    match: async (key) => (s.has(key) ? new Response(s.get(key).body, { headers: s.get(key).headers }) : undefined),
  };
};
globalThis.caches = { open, delete: async (name) => shelves.delete(name), match: async (key, { cacheName }) => (await open(cacheName)).match(key) };

/** The Next server: the number in the address is written all through its answer. */
let build = 'one', down = false, status = 200;
globalThis.fetch = async (input, init = {}) => {
  if (down) throw new TypeError('offline');
  const path = typeof input === 'string' ? input : new URL(input.url).pathname;
  const data = new Headers(init.headers ?? input.headers).get('RSC') === '1';
  const id = path.split('/').pop();
  return new Response(`${build} ${data ? 'data' : 'page'} ${path} ["id","${id}"]`, {
    status, headers: { 'content-type': data ? 'text/x-component' : 'text/html' },
  });
};
const on = {};
globalThis.self = { location: { origin: 'https://app.test' }, addEventListener: (type, run) => { on[type] = run; } };
await import(`data:text/javascript,${encodeURIComponent(readFileSync(file, 'utf8'))}`);

const life = (type) => { let done; on[type]({ waitUntil: (p) => { done = p; } }); return done; };
/** What the worker answers, or null when it leaves the request to the browser. */
async function ask(path, { mode = 'navigate', method = 'GET', headers = {}, origin = 'https://app.test' } = {}) {
  let answer = null;
  on.fetch({ request: { url: origin + path, mode, method, headers: new Headers(headers) }, respondWith: (p) => { answer = p; }, stopImmediatePropagation() {} });
  return answer;
}
const tap = { mode: 'cors', headers: { RSC: '1' } };
const drill = async (name, run) => {
  try { await run(); } catch (e) { console.log(`FAIL ${name}`); throw e; }
  down = false; status = 200;
  console.log(`ok   ${name}`);
};

await drill('install and activate save a page and its data for all three', async () => {
  await life('install'); await life('activate');
  assert.equal(shelves.get('reprush-workout-pages').size, 6);
});
await drill('no signal: a reload and a tap both get the page, with the real number', async () => {
  down = true;
  for (const [path, id] of [['/workout/session/-1798478494833', '-1798478494833'], ['/workout/finish/535', '535'], ['/workout/summary/-2', '-2']]) {
    for (const [ask2, kind, type] of [[{}, 'page', 'text/html'], [tap, 'data', 'text/x-component']]) {
      const res = await ask(path, ask2);
      const text = await res.text();
      assert(text.startsWith(`one ${kind}`) && text.includes(`["id","${id}"]`) && !text.includes('987654321012'), text);
      assert.equal(res.headers.get('content-type'), type);
    }
  }
});
await drill('with signal the server answers, and a server restarting counts as none', async () => {
  build = 'live';
  assert((await (await ask('/workout/session/5')).text()).startsWith('live page'));
  status = 502;
  assert((await (await ask('/workout/session/5')).text()).startsWith('one page'));
});
await drill('everything else is left alone', async () => {
  down = true;
  for (const [path, how] of [['/workout'], ['/home', tap], ['/workout/session/5', { mode: 'cors' }],
    ['/workout/session/5', { method: 'POST' }], ['/workout/session/5', { origin: 'https://api.test' }],
    ['/workout/session/5', { mode: 'cors', headers: { RSC: '1', 'Next-Router-Prefetch': '1' } }]]) {
    assert.equal(await ask(path, how), null, `${path} ${JSON.stringify(how)}`);
  }
});
await drill('an install that fails half way leaves the old pages in place', async () => {
  build = 'two'; status = 500;
  await assert.rejects(life('install'));
  down = true;
  assert((await (await ask('/workout/finish/9')).text()).startsWith('one page'));
});
console.log('offline pages ok');
