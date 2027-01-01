/**
 * The workout pages (live, finish, summary) open without signal, whatever the workout's number is.
 *
 * Why: the address holds the number (`/workout/session/-1712…` for one started offline), so a copy
 * saved by address never matches. One copy of each page is saved under a stand-in number when the
 * worker installs, and the real number is written in as it is handed out.
 *
 * Load-bearing: both the document (a reload) and Next's data request (a tap inside the app) are
 * saved. Without the second, every tap would load the whole page again, and writes that a full
 * phone holds only in memory would go with it.
 *
 * ponytail: tied to Next 14 (the `RSC` header, the number sitting in the answer as plain text). A
 * Next upgrade has to re-run `tools/checks/offline-pages.mjs` and a drill with the signal off.
 */
const STAND_IN = '987654321012';
const PAGES = ['session', 'finish', 'summary'];
const SHELF = 'reprush-workout-pages';
const INCOMING = `${SHELF}-next`;
const WORKOUT = /^\/workout\/(session|finish|summary)\/(-?\d+)$/;
/** The same patience as other pages get (`networkTimeoutSeconds` in next.config.js). */
const PATIENCE_MS = 5_000;

const copyName = (page, data) => `/workout/${page}/${STAND_IN}${data ? '?rsc' : ''}`;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const incoming = await caches.open(INCOMING);
    await Promise.all(PAGES.flatMap((page) => [false, true].map(async (data) => {
      const res = await fetch(`/workout/${page}/${STAND_IN}`, { cache: 'no-store', headers: data ? { RSC: '1' } : {} });
      if (!res.ok) throw new Error(`could not save the ${page} page`);
      await incoming.put(copyName(page, data), res);
    })));
  })());
});

// Only now: an install that failed half way must leave the old pages beside the old code they load.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const incoming = await caches.open(INCOMING);
    const shelf = await caches.open(SHELF);
    for (const key of await incoming.keys()) await shelf.put(key, await incoming.match(key, { ignoreVary: true }));
    await caches.delete(INCOMING);
  })());
});

async function workoutPage(request, page, id, data) {
  let answer;
  try {
    const late = new Promise((_, no) => { setTimeout(no, PATIENCE_MS); });
    answer = await Promise.race([fetch(request), late]);
  } catch { /* no signal */ }
  // 5xx is the server restarting, which the person can do nothing about either.
  if (answer && answer.status < 500) return answer;

  const copy = await caches.match(copyName(page, data), { cacheName: SHELF, ignoreVary: true });
  if (!copy) return answer || Response.error();
  const headers = new Headers(copy.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  return new Response((await copy.text()).split(STAND_IN).join(id), { headers });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const found = url.origin === self.location.origin && url.pathname.match(WORKOUT);
  if (!found || request.method !== 'GET') return;
  const data = request.headers.get('RSC') === '1';
  if (request.mode !== 'navigate' && (!data || request.headers.get('Next-Router-Prefetch'))) return;
  // The general page rule listens too, and a request takes one answer.
  event.stopImmediatePropagation();
  event.respondWith(workoutPage(request, found[1], found[2], data));
});
