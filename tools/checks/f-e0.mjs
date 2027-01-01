/**
 * Proves the data layer behind squad E's screens against this copy's own API.
 * `node tools/stack.mjs reseed e && node tools/checks/f-e0.mjs`
 *
 * It turns the `lib/` files into JavaScript with the frontend's `typescript` and runs them with a
 * small fake browser. It writes to the database (one Spark claim), so reseed afterwards.
 * Change the port with API=http://localhost:4151.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lib = resolve(here, '../../frontend/src/lib');
const require_ = createRequire(join(lib, '../../package.json'));
const ts = require_('typescript');
const API = process.env.API ?? 'http://localhost:4151';
process.env.NEXT_PUBLIC_API_URL = API;

const store = new Map();
const localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
Object.assign(globalThis, {
  localStorage,
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  window: { localStorage, location: { pathname: '/friends' }, addEventListener() {}, dispatchEvent: () => true, setInterval() {} },
  document: { hidden: false, addEventListener() {} },
});

const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const req = (spec) => {
    // Screen code: nothing here draws, so the self-check does not need it.
    if (spec === '@/components/kit/shell/load') return { useLoad: () => ({}) };
    if (!spec.startsWith('.') && !spec.startsWith('@/')) return require_(spec);
    const base = spec.startsWith('@/') ? join(lib, '..', spec.slice(2)) : resolve(dirname(file), spec);
    const found = [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find(existsSync);
    if (!found) throw new Error(`cannot find ${spec} from ${file}`);
    return load(found);
  };
  new Function('require', 'module', 'exports', js)(req, module, module.exports);
  return module.exports;
}
const use = (name) => load(join(lib, `${name}.ts`));

let failed = 0;
const check = (ok, msg) => { if (!ok) { failed++; console.log(`  FAIL ${msg}`); } else console.log(`  ok   ${msg}`); };
const section = (t) => console.log(`\n${t}`);

async function signIn(email) {
  const r = await fetch(`${API}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'TestRush@2025' }),
  });
  const body = await r.json();
  if (!body.token) throw new Error(`could not sign in as ${email}: ${r.status}`);
  store.set('reprush_token', body.token);
  store.set('reprush_user_v1', JSON.stringify(body.user));
  return body.user;
}
const signOut = () => { store.delete('reprush_token'); store.delete('reprush_user_v1'); };

const { peopleApi, sayNo, MASKED } = use('api/people');
const { postsApi } = use('api/posts');
const { rewardsApi } = use('api/rewards');
const { meApi } = use('api/me');
const { storeApi } = use('api/store');
const { historyApi } = use('api/history');
const { notificationsApi } = use('api/notifications');
const http = use('api/client').default;
let asked = 0;
http.interceptors.request.use((c) => { asked++; return c; });
const data = async (p) => (await p).data;

/** Every field of the type is there (it may be null, never missing). */
function fields(label, value, names) {
  const missing = names.split(' ').filter((n) => !value || value[n] === undefined);
  check(!missing.length, `${label}${missing.length ? `: missing ${missing.join(', ')}` : ''}`);
}
const CARD = 'id name username avatarId profileImage';
const POST = 'sessionId user rank mine completedAt day caption privacy durationSec volumeKg sets prs muscles exercises reactions myReaction comments tags bodyweightKg';

section('1. self-checks');
for (const f of ['workout-name', 'history-stats', 'medal-words', 'use-paged', 'ranks', 'muscles']) {
  try { console.log(`  ok   ${use(f).__selfcheck()}`); } catch (e) { check(false, e.message); }
}

await signIn('test@reprush.test');
section('2. every read answers with every field of its type');
const friends = await data(peopleApi.friends());
fields(`friends (${friends.friends.length}, in ${friends.incoming.length}, out ${friends.outgoing.length})`, friends, 'friends incoming outgoing');
fields('friend row', friends.friends[0], `${CARD} rank since trained alerts`);
fields('request row', friends.incoming[0], `${CARD} rank since`);
check(friends.friends.map((f) => f.trained?.state).join() === 'now,today,yesterday,days', 'trained: now, today, yesterday, days');
const found = await data(peopleApi.search('@may'));
fields(`search (${found.length})`, found[0], `${CARD} status mutual`);
const maya = await data(peopleApi.profile('mayalifts'));
const PROFILE = 'viewer locked header rank place level workouts bestStreak streak records versus trained';
fields(`profile friend, viewer ${maya.viewer}`, maya, PROFILE);
fields('profile header', maya.header, `${CARD} bio joinedAt title border banner medals`);
check(maya.viewer === 'friend' && maya.versus.length === 3 && maya.streak !== null, `versus ${JSON.stringify(maya.versus)}`);
const sakib = await data(peopleApi.profile('sakibk'));
check(sakib.viewer === 'outgoing' && sakib.locked && sakib.rank === null && sakib.header.bio === null && !sakib.header.medals.length, 'sakibk is locked');
const self = await data(peopleApi.profile('rushtester'));
check(self.viewer === 'self' && self.streak !== null && self.versus === null && self.trained === null, 'my own profile');
const asStranger = await data(peopleApi.profile('rushtester', 'stranger'));
check(asStranger.viewer === 'self' && !asStranger.locked && asStranger.streak === null && asStranger.header.joinedAt === null, 'as a stranger');
check((await data(peopleApi.blocks())).length === 0, 'blocks empty');
fields('report reasons (comment)', (await data(peopleApi.reasons('comment')))[0], 'id label kinds');
check((await data(peopleApi.reasons('person'))).every((r) => r.id !== 'danger'), 'no "danger" for a person');
fields('privacy', await data(peopleApi.privacy()), 'privateProfile hideBodyweight showTrainingNow allowTags');
const invite = await data(peopleApi.invite());
fields(`invite ${invite.code}, joined ${invite.joined.length}`, invite, 'code link claimedFrom joined quests');
for (const scope of ['friends', 'global']) {
  for (const metric of ['bodyrank', 'lp', 'volume', 'streak']) {
    const b = await data(peopleApi.board(scope, metric));
    fields(`board ${scope} ${metric} (${b.total})`, b, 'rows me total nextCursor');
    check(b.nextCursor === null && !JSON.stringify(b).includes('display'), '  one page, no cursor, no display');
  }
}
const routine = await data(peopleApi.sharedRoutine('DEVPPL'));
fields(`shared routine "${routine.name}"`, routine, 'code name owner note routines');
check(!JSON.stringify(routine).includes('weightKg') && !JSON.stringify(routine).includes('notes'), `  no weights or notes; ${JSON.stringify(routine.routines[0].exercises[0])}`);
const sent = await data(peopleApi.sentRoutine(1));
check(sent?.routines[0].exercises.length === 5 && sent.owner.id === friends.friends[0].id, `sent routine from ${sent?.owner.name}`);

const feed = await data(postsApi.feed('friends'));
fields(`feed friends (${feed.posts.length}, more ${!!feed.nextCursor})`, feed.posts[0], POST);
check(feed.posts.every((p) => p.completedAt && p.bodyweightKg === null), 'friends feed has times, no bodyweight');
const disc = await data(postsApi.feed('discovery'));
check(disc.posts.length > 0 && disc.posts.every((p) => p.privacy === 'discovery'), `discovery (${disc.posts.length})`);
const stranger = disc.posts.find((p) => !p.mine && !friends.friends.some((f) => f.id === p.user.id));
if (stranger) check(stranger.completedAt === null && /^\d{4}-\d\d-\d\d$/.test(stranger.day), `stranger's post has a day, no time (${stranger.user.name})`);
else console.log('  --   no stranger post on the first page');
fields('one post', await data(postsApi.one(feed.posts[0].sessionId)), POST);
const talked = feed.posts.find((p) => p.comments > 0);
fields('comments', (await data(postsApi.comments(talked.sessionId)))[0], 'id text createdAt mine user');
const mineReacted = (await data(postsApi.myReactions()));
fields(`my reactions got ${mineReacted.got.length}, gave ${mineReacted.gave.length}`, mineReacted.got[0], 'person emoji at sessionId workout');
fields('who reacted (mine)', await data(postsApi.whoReacted(mineReacted.got[0].sessionId)), 'total people');
const theirs = feed.posts.find((p) => !p.mine && p.reactions.length);
const who = await data(postsApi.whoReacted(theirs.sessionId));
check(who.total === theirs.reactions.reduce((n, r) => n + r.count, 0) && who.people.length > 0, `who reacted (theirs) ${who.total}`);

const rewards = await data(rewardsApi.me());
fields(`rewards level ${rewards.level.level}, ${rewards.currency} Spark`, rewards, 'level currency avatar streak quests medals equippedMedals levelRewards lifetime sessionSpark justAwarded');
const overview = await data(meApi.overview());
fields('me', overview, 'header preferences layout memories last7 totals streaks levels ranks activity counts');
check((await data(meApi.cards())).length === 6, 'cards');
const shelf = await data(storeApi.all());
fields(`store ${shelf.items.length} items, ${shelf.spark} Spark, wearing ${JSON.stringify(shelf.wearing)}`, shelf, 'spark level wearing items');
fields('store item', shelf.items[0], 'id kind name price owned free paint');
check(!shelf.items.some((i) => ['theme.dark', 'theme.winter'].includes(i.id)) && shelf.items.filter((i) => i.kind === 'theme').length === 7, 'seven themes, no old ones');
const past = await data(historyApi.all());
fields(`history ${past.length}`, past[0], 'id workoutType date startedAt completedAt durationSec totalVolume totalSets warmupSets totalReps exerciseCount exercises prs notes');
const lifts = await data(historyApi.lifts());
fields(`lifts ${lifts.length}`, lifts[0], 'key exerciseId name times bestKg lastAt rank');
const lift = await data(historyApi.lift(lifts[0].key));
fields(`lift ${lift.name}, ${lift.sessions.length} days`, lift, 'exerciseId name sessions best totals');
const named = lifts.find((l) => !l.exerciseId);
if (named) fields(`lift by name ${named.name}`, await data(historyApi.lift(named.key)), 'exerciseId name sessions best totals');
else {
  const byName = await data(historyApi.lift(`name:${lifts[0].name}`));
  fields(`lift by name ${lifts[0].name} (${byName.sessions.length} days)`, byName, 'exerciseId name sessions best totals');
}
const stats = use('history-stats').statsFor(past, 30, { weekStart: 'monday', analysisWindow: 'rolling' }, new Date());
console.log(`  --   30 days: ${stats.workouts} workouts, ${stats.volumeKg} kg, favourite ${stats.favourite}`);

const list = await data(notificationsApi.list());
fields(`notifications ${list.items.length}, unread ${list.unread}`, list, 'items unread nextCursor');
fields('notification', list.items[0], 'id type at title body href person people rank unread');
for (const n of list.items.slice(0, 11)) console.log(`       ${n.type.padEnd(9)} ${n.title} | ${n.body ?? ''} -> ${n.href}`);
const second = await data(notificationsApi.list(list.nextCursor));
check(list.items.length === 20 && second.items.length > 0 && second.nextCursor === null, `second page ${second.items.length}`);
check(list.items.concat(second.items).every((n, i, a) => !i || a[i - 1].at >= n.at), 'newest first');
check(list.unread === 3 && (await data(notificationsApi.unread())).count === 3, '3 unread');
check((await data(notificationsApi.seen(list.items[0].at))).count === 0, 'seen clears them');
for (const n of list.items.concat(second.items).filter((x) => x.href.startsWith('/friends/post/'))) {
  if (!(await data(postsApi.one(Number(n.href.split('/').pop()))))) check(false, `dead link ${n.href}`);
}

section('3. a visitor gets nothing extra');
const clean = (label, p) => {
  const json = JSON.stringify(p);
  check(!/"(currency|minutes|activity|volumeKg)"/.test(json) && !/"joinedAt":(?!null)/.test(json), label);
};
clean('as: stranger on mayalifts', await data(peopleApi.profile('mayalifts', 'stranger')));
signOut();
const guest = await data(peopleApi.profile('mayalifts'));
check(guest.viewer === 'guest' && guest.streak === null && guest.versus === null && guest.trained === null, 'guest');
clean('signed out', guest);
const open = await data(peopleApi.sharedRoutine('DEVPPL'));
check(open?.note === null && open.routines[0].exercises.length === 5, 'shared routine signed out');
await signIn('test@reprush.test');

section('4. not there is null');
check((await data(peopleApi.profile('nobody'))) === null, 'profile nobody');
check((await data(postsApi.one(999999))) === null, 'post 999999');
check((await data(historyApi.one(999999))) === null, 'workout 999999');
check((await data(peopleApi.sharedRoutine('NOPE12'))) === null, 'routine NOPE12');
check((await data(historyApi.lift('nonsense'))) === null, 'lift nonsense');
// 56 is mine in a first seed; a reseed gives new ids, so fall back to my newest.
const known = past.some((r) => r.id === 56) ? 56 : past[0].id;
const w = await data(historyApi.one(known));
check(w?.sets.length > 0 && Array.isArray(w.records), `workout ${known}: ${w?.sets.length} sets, records ${JSON.stringify(w?.records)}`);

section('5. block and unblock Maya');
const mayaId = maya.header.id;
let withMaya = null;
for (const p of feed.posts.filter((x) => x.comments && x.user.id !== mayaId)) {
  if ((await data(postsApi.comments(p.sessionId))).some((c) => c.user.id === mayaId)) { withMaya = p.sessionId; break; }
}
if (!withMaya) {
  await signIn('maya@reprush.test');
  withMaya = feed.posts.find((p) => p.mine).sessionId;
  await postsApi.comment(withMaya, 'Check comment.');
  await signIn('test@reprush.test');
}
const before = await data(peopleApi.board('global', 'lp'));
const state = async () => ({
  friends: (await data(peopleApi.friends())).friends.some((f) => f.id === mayaId),
  search: (await data(peopleApi.search('may'))).some((f) => f.id === mayaId),
  feed: (await data(postsApi.feed('friends'))).posts.some((p) => p.user.id === mayaId),
  comments: (await data(postsApi.comments(withMaya))).some((c) => c.user.id === mayaId),
});
const had = await state();
check(Object.values(had).every(Boolean), `before: ${JSON.stringify(had)}`);
await peopleApi.block(mayaId);
const after = await state();
check(Object.values(after).every((v) => !v), `blocked: ${JSON.stringify(after)}`);
const board = await data(peopleApi.board('global', 'lp'));
check(board.total === before.total && !board.rows.some((r) => r.user.id === mayaId) && board.rows.some((r) => r.user.name === MASKED.name && r.user.id === null), `board keeps ${board.total} rows, one masked`);
check((await data(peopleApi.profile('mayalifts'))) === null, 'her profile is gone');
check(!(await data(notificationsApi.list())).items.some((n) => n.person?.id === mayaId), 'gone from notifications');
check((await data(peopleApi.blocks()))[0]?.name === 'Maya Rahman', 'listed under blocked, by name');
await peopleApi.unblock(mayaId);
check(Object.values(await state()).every(Boolean), 'unblocked: back');

section('6. short search, Spark, sample writes, words');
const n = asked;
check((await data(peopleApi.search('p'))).length === 0 && (await data(peopleApi.search('@p'))).length === 0 && asked === n, 'one letter asks nothing');
const quest = (await data(peopleApi.invite())).quests[0];
check(quest.currency === 25, `invite quest pays ${quest.currency}`);
if (quest.done && !quest.claimed) {
  const was = (await data(rewardsApi.me())).currency;
  const now = await data(rewardsApi.claim(quest.key));
  check(now.currency - was === 25, `claimed: ${was} -> ${now.currency}`);
} else console.log('  --   quest already claimed: reseed to test the payment');
const refused = await rewardsApi.claim(quest.key).catch((e) => e);
check(sayNo(refused, 'x') === 'Already yours.', `a second claim: ${sayNo(refused, 'x')}`);
const code = await peopleApi.useCode('NOPE12').catch((e) => e);
check(sayNo(code, 'x') === 'Nobody has that code. Check the letters.', sayNo(code, 'x'));
check(sayNo(new Error('net'), 'x').startsWith('No signal'), 'no answer reads as no signal');

const start = (await data(storeApi.all())).spark;
const twice = await Promise.all([storeApi.buy('theme.iron'), storeApi.buy('theme.iron')].map((p) => p.catch((e) => e)));
const bought = await data(storeApi.all());
check(bought.spark === start - 300 && bought.items.find((i) => i.id === 'theme.iron').owned, `two taps, one payment: ${start} -> ${bought.spark} (${twice.length})`);
check(sayNo(await storeApi.buy('theme.iron').catch((e) => e), 'x') === 'Already yours.', 'buy again refused');
await storeApi.wear('title', 'title.fresh-meat');
check((await data(meApi.overview())).header.cosmetics.title.label === 'Fresh Meat', 'sample title is laid over me');
await storeApi.wear('title', 'title.grinder');
check((await data(meApi.overview())).header.cosmetics.title.label === 'The Grinder', 'real title again');

const post = (await data(postsApi.feed('friends'))).posts.find((p) => p.mine);
check((await data(postsApi.edit(post.sessionId, { caption: '  Edited  ' }))).caption === 'Edited', 'edit caption');
await postsApi.remove(post.sessionId);
check((await data(postsApi.one(post.sessionId))) === null && !(await data(postsApi.feed('friends'))).posts.some((p) => p.sessionId === post.sessionId), 'removed post is gone');
const said = (await data(postsApi.comments(talked.sessionId)))[0];
await peopleApi.report({ kind: 'comment', id: said.id, reason: 'spam' });
check(!(await data(postsApi.comments(talked.sessionId))).some((c) => c.id === said.id), 'reported comment hidden');
// A Discovery post, so the other account below is allowed to see it.
const open_ = (await data(postsApi.feed('discovery'))).posts.find((p) => !p.mine);
await peopleApi.report({ kind: 'post', id: open_.sessionId, reason: 'spam' });
check((await data(postsApi.one(open_.sessionId))) === null, 'reported post hidden');
await signIn('arif@reprush.test');
check((await data(postsApi.one(open_.sessionId))) !== null, 'another account does not inherit my reports');

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
