/**
 * Runs the self-checks of `lib/setup.ts` and `lib/next-path.ts`, and a phone's storage through one setup.
 * `node tools/checks/setup-rules.mjs [folder with the two files]`
 *
 * They also run in the browser at load, but a mistake there is a blank sign-up page, so this finds it first.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const lib = resolve(dirname(fileURLToPath(import.meta.url)), process.env.LIB ?? '../../frontend/src/lib');
const from = resolve(process.argv[2] ?? lib);
const ts = createRequire(join(lib, '../../package.json'))('typescript');

/** `blocked` is private browsing with storage off. */
const box = (blocked) => {
  const m = new Map();
  const no = () => { throw new Error('storage is off'); };
  return blocked
    ? { getItem: no, setItem: no, removeItem: no }
    : { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), map: m };
};
function boot(window) {
  const done = {};
  const load = (name) => {
    if (done[name]) return done[name].exports;
    const file = [join(from, `${name}.ts`), join(lib, `${name}.ts`)].find(existsSync);
    const js = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: 'commonjs', target: 'es2020' } }).outputText;
    const module = (done[name] = { exports: {} });
    new Function('module', 'exports', 'require', 'window', js)(module, module.exports, (p) => (p.startsWith('./') ? load(p.slice(2)) : {}), window);
    return module.exports;
  };
  return { setup: load('setup'), next: load('next-path') };
}
const is = (got, want, what) => { if (got !== want) { console.error(`FAIL ${what}: got ${got}, want ${want}`); process.exit(1); } };

for (const blocked of [false, true]) {
  const window = { localStorage: box(blocked), sessionStorage: box(blocked) };
  let { setup, next } = boot(window);
  const reopen = () => { if (!blocked) ({ setup, next } = boot({ ...window, sessionStorage: box(false) })); };
  const me = { id: 7, role: 'user' };

  is(next.landing(me), '/home', 'an account from before v3 is never sent to setup');
  next.rememberNext('/routine/ABC');
  setup.openSetup(7);
  is(next.landing(me), '/welcome?setup=meet', 'a new account starts setup');
  is(next.landing({ id: 8, role: 'admin' }), '/routine/ABC', 'another account on this phone owes nothing');
  next.rememberNext('/routine/ABC');
  next.rememberNext('https://evil.example');

  setup.storeSetup(7, { answers: { name: 'Sam', exp: 'never' }, unsent: ['exp'] });
  reopen();
  is(next.landing(me), '/welcome?setup=goal', 'closing the app continues at the same question');
  is(setup.loadSetup(7).unsent.join(), 'exp', 'unsent answers survive');
  setup.openSetup(7);
  is(next.landing(me), '/welcome?setup=goal', 'opening twice loses nothing');

  is(setup.anyoneOpen(), true, 'somebody owes setup');
  setup.setupLater(7);
  is(next.landing(me), '/routine/ABC', 'put off: the app opens, at the shared link');
  is(next.landing(me), '/home', 'the link is used once');
  setup.openSetup(9);
  is(next.landing({ id: 9 }), '/welcome?setup=meet', 'putting it off is for one person, not the next one to sign up');
  setup.closeSetup(9);
  if (!blocked) {
    reopen();
    is(next.landing(me), '/welcome?setup=goal', 'put off only until the app opens again');
    setup.finishSetup(7);
    is(next.landing(me), '/welcome?setup=explain', 'saved: straight to the explainers');
    window.localStorage.setItem('reprush_setup_open', '{"7":"open"}');
    window.localStorage.removeItem('reprush_setup_v3:7'); // what a log out does
    is(next.landing(me), '/welcome?setup=1', 'logged out: still owed');
    setup.finishSetup(7);
    is(next.landing(me), '/welcome?setup=1', 'saved: the explainers are left');
    setup.closeSetup(7);
    is(next.landing(me), '/home', 'done');
    is(setup.anyoneOpen(), false, 'nobody owes setup');
    is([...window.localStorage.map.keys()].filter((k) => k.includes('v3')).length, 0, 'no answers left behind');
  }
}
console.log('setup rules ok: storage on and storage off');
