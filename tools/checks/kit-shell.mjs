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

/* saved.ts never throws (case 104), and keeps accounts apart. */
const saved = load('saved.ts', { '@/lib/token': { getToken: () => globalThis.token ?? null } });
const store = new Map();
const storage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
};
globalThis.window = { localStorage: storage };
saved.writeSaved('a', 1);
assert.equal(store.size, 0, 'no account, nothing written');
assert.equal(saved.loginGone(), false, 'no profile is not a lost login');
store.set('reprush_user_v1', '{"id":7}');
saved.writeSaved('ranks/me', { x: 1 });
assert.deepEqual(saved.readSaved('ranks/me'), { x: 1 });
assert.ok(store.has('reprush_load_v1/ranks/me:7'), 'the key carries the account');
store.set('reprush_user_v1', '{"id":8}');
assert.equal(saved.readSaved('ranks/me'), undefined, 'another account sees nothing');
assert.equal(saved.loginGone(), true, 'a profile with no token');
globalThis.token = 't';
assert.equal(saved.loginGone(), false);
storage.setItem = () => { throw new Error('full'); };
saved.writeSaved('a', 1);
storage.getItem = () => { throw new Error('off'); };
assert.equal(saved.readSaved('a'), undefined);
assert.equal(saved.loginGone(), false);

console.log(verdict);
