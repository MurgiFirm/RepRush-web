/**
 * Drill for where a person lands after logging in: `node tools/checks/sign-in.mjs`, about a second, no server.
 * Optional arguments: another account.ts and auth-context.tsx.
 *
 * Why it exists: another person on the phone means a fresh page, and a plain reload beat the
 * caller's own navigation, so a new account landed back on the empty sign-up form. It runs the
 * real `AuthProvider` with a pretend React, and reads the screens for a way around it.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../frontend/${p}`, import.meta.url));
const [accountFile = at('src/lib/account.ts'), contextFile = at('src/lib/auth-context.tsx')] = process.argv.slice(2);
const ts = createRequire(process.env.TS_FROM ?? at('package.json'))('typescript');
const js = (file) => ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: 'ESNext', target: 'ES2020', jsx: ts.JsxEmit.ReactJSX } }).outputText;
const url = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
// Either quote: TypeScript writes the JSX import with double ones.
const use = (code, map) => Object.entries(map).reduce((c, [from, to]) => c.replaceAll(`'${from}'`, JSON.stringify(to)).replaceAll(`"${from}"`, JSON.stringify(to)), code);

let went = [];
const m = new Map();
globalThis.window = {
  localStorage: { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } },
  dispatchEvent() {}, addEventListener() {},
  location: { origin: 'https://app.test', reload: () => went.push('reload'), replace: (to) => went.push(`load ${to}`) },
};
globalThis.router = { replace: (to) => went.push(`push ${to}`) };
globalThis.me = async () => ({ data: {} });

const fake = {
  react: url(`export const createContext = () => ({ Provider: 'p' }), useContext = () => null, useEffect = () => {},
    useState = (v) => [v, () => {}], useReducer = (_, v) => [v, () => {}], useRef = (v) => ({ current: v });`),
  'react/jsx-runtime': url('export const jsx = (type, props) => ({ type, props }), jsxs = jsx;'),
  'next/navigation': url("export const usePathname = () => '/sign-up', useRouter = () => globalThis.router;"),
  './api': url('export const authApi = { me: () => globalThis.me(), login: async () => ({ data: globalThis.answer }) };'),
  './api/client': url('export const askForLogin = () => {}, isPublicRoute = () => true;'),
  './clerk-signout': url('export const clerkSignOut = async () => {};'),
  './offline': url('export const flushOutbox = async () => {};'),
  './push': url('export const disablePush = async () => {};'),
};
let pages = 0;
/** One page load: the account store and the provider fresh, the phone's storage kept. */
async function open() {
  const account = url(`${js(accountFile)}\n//${++pages}`);
  const context = await import(url(`${use(js(contextFile), { ...fake, './account': account })}\n//${pages}`));
  went = [];
  return { ...context.AuthProvider({ children: null }).props.value, ownPath: context.ownPath, A: await import(account) };
}
const person = (id) => ({ token: `x.${Buffer.from(JSON.stringify({ sub: id })).toString('base64url')}.y`, user: { id, email: `${id}@app.test` } });
const drill = async (name, run) => {
  try { m.clear(); await run(); } catch (e) { console.log(`FAIL ${name}`); throw e; }
  console.log(`ok   ${name}`);
};

await drill('a new phone goes there without loading again', async () => {
  const p = await open();
  p.enter(person(7), '/welcome?setup=1');
  assert.deepEqual(went, ['push /welcome?setup=1']);
});
await drill('someone else: a fresh page, at the address the caller wanted', async () => {
  const p = await open();
  p.enter(person(7)); went = [];
  p.enter(person(9), '/welcome?setup=1');
  assert.deepEqual(went, ['load /welcome?setup=1']);
});
await drill('the same after a password login, with the address worked out from who it is', async () => {
  const p = await open();
  p.enter(person(7)); went = [];
  globalThis.answer = person(9);
  await p.login('a@app.test', 'pw', (u) => `/hello/${u.id}`);
  assert.deepEqual(went, ['load /hello/9']);
});
await drill('a login page that answers 200 logs nobody in and nobody out', async () => {
  const p = await open();
  p.enter(person(7));
  assert.throws(() => p.enter('<html>'));
  globalThis.me = async () => ({ data: '<html>log in</html>' });
  await p.refresh();
  assert.equal(JSON.parse(m.get('reprush_user_v1:7')).id, 7);
});
await drill('only a page of this app is followed from ?next=', async () => {
  const { ownPath } = await open();
  assert.equal(ownPath('/routine/ab?x=1'), '/routine/ab?x=1');
  for (const bad of ['javascript:alert(1)', 'https://evil.test/', '//evil.test', '/\\evil.test', null]) assert.equal(ownPath(bad), null, String(bad));
});
await drill('no screen sets a token and then navigates on its own', () => {
  for (const dir of ['src/app', 'src/components']) {
    for (const name of readdirSync(at(dir), { recursive: true }).filter((f) => f.endsWith('.tsx'))) {
      assert(!/\bsetToken\b/.test(readFileSync(at(`${dir}/${name}`), 'utf8')), `${dir}/${name}: hand the answer to enter() in auth-context`);
    }
  }
});
console.log('sign in ok');
