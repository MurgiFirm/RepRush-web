/**
 * Checks the shell's rules with no browser and no server:
 * `node tools/checks/kit-shell.mjs` prints "shell ok".
 *
 * Why it exists: where Back goes, what a tab tap does and whether broken storage
 * can throw are easy to get wrong and invisible to a type check.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const shell = join(root, 'frontend/src/components/kit/shell');
const ts = createRequire(join(root, 'frontend/package.json'))('typescript');

/** Runs one TypeScript file on its own; `deps` stands in for its imports. */
function load(file, deps = {}) {
  const code = ts.transpileModule(readFileSync(join(shell, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', code)(mod, mod.exports, (name) => deps[name]);
  return mod.exports;
}

const rules = load('nav-rules.ts');
const verdict = rules.__selfcheck();

/* saved.ts never throws (case 104), and keeps accounts apart, through the real account.ts. */
const store = new Map();
const storage = {
  get length() { return store.size; },
  key: (i) => [...store.keys()][i] ?? null,
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};
globalThis.window = { localStorage: storage, addEventListener() {}, dispatchEvent() {} };
const tokenFor = (id) => `x.${Buffer.from(JSON.stringify({ sub: id })).toString('base64')}.y`;
const account = load('../../../lib/account.ts');
const saved = load('saved.ts', { '@/lib/account': account });

saved.writeSaved('a', 1);
assert.equal(store.size, 0, 'no account, nothing written');
assert.equal(saved.loginGone(), false, 'nobody is not a lost login');
account.setToken(tokenFor(7));
saved.writeSaved('ranks/me', { x: 1 });
assert.deepEqual(saved.readSaved('ranks/me'), { x: 1 });
assert.ok(store.has('reprush_load_v1/ranks/me:7'), 'the key carries the account');
account.expireToken();
assert.equal(saved.loginGone(), true, 'an account with no token');
assert.deepEqual(saved.readSaved('ranks/me'), { x: 1 }, 'a run-out login keeps the last answers');
account.setToken(tokenFor(8));
assert.equal(saved.readSaved('ranks/me'), undefined, 'another account sees nothing');
assert.equal(saved.loginGone(), false);
assert.ok(!store.has('reprush_load_v1/ranks/me:7'), 'and the first one’s answers are gone');
storage.setItem = () => { throw new Error('full'); };
saved.writeSaved('a', 1);
storage.getItem = () => { throw new Error('off'); };
assert.equal(saved.readSaved('a'), 1, 'a full phone still has it in memory');
assert.equal(saved.readSaved('never'), undefined);
assert.equal(typeof saved.loginGone(), 'boolean', 'storage switched off must not throw');

console.log(verdict);
