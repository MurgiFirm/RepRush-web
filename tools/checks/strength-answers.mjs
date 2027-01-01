/**
 * Runs the self-checks behind the Strength screens' answers.
 * `node tools/checks/strength-answers.mjs`
 *
 * Compiles the three files and whatever they import with the repo's own
 * `typescript` into a temp folder, then runs each `__selfcheck()`. Type-only
 * imports vanish when compiled, so no axios and no browser are needed.
 * Then two things a self-check cannot see: that a screen's calls type-check,
 * and that signing in as someone else shows none of the last account's samples.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '../../frontend/src');
const ts = createRequire(join(src, '../package.json'))('typescript');
const out = mkdtempSync(join(tmpdir(), 'strength-'));
const seen = new Set();

function compile(file) {
  const target = join(out, relative(src, file)).replace(/\.ts$/, '.js');
  if (seen.has(file)) return target;
  seen.add(file);
  mkdirSync(dirname(target), { recursive: true });
  // No server and no axios here: every request gets the same nearly empty account.
  if (relative(src, file).replace(/\\/g, '/') === 'lib/api/client.ts') {
    writeFileSync(target, `const me = { lifetime: { workouts: 0 }, streak: { best: 0 }, avatar: {}, bodyrank: { placements: { done: 0 } }, friends: [] };
exports.default = { get: async (url) => ({ data: url.includes('sessions') ? [] : me }) };`);
    return target;
  }
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText.replace(/require\("((?:\.|@\/)[^"]*)"\)/g, (_, spec) => {
    const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : resolve(dirname(file), spec);
    const found = [`${base}.ts`, join(base, 'index.ts')].find(existsSync);
    if (!found) throw new Error(`unexpected import ${spec} in ${file}`);
    const rel = relative(dirname(target), compile(found)).replace(/\\/g, '/');
    return `require("${rel.startsWith('.') ? rel : `./${rel}`}")`;
  });
  writeFileSync(target, js);
  return target;
}

/** What a Strength screen writes. Type-checked against the real tsconfig, never written to disk. */
const SCREEN = `
import { useAuth } from '@/lib/auth-context';
import { homeApi } from '@/lib/api/home';
import { ranksApi } from '@/lib/api/ranks';
export function Screen() {
  const { user } = useAuth();
  if (user) void [homeApi.starter(user), ranksApi.overview(user), ranksApi.lift('x', user)];
}
`;

function screenTypeChecks() {
  const root = resolve(src, '..');
  const tsconfig = join(root, 'tsconfig.json');
  const { options } = ts.parseJsonConfigFileContent(
    ts.readConfigFile(tsconfig, ts.sys.readFile).config, ts.sys, root, undefined, tsconfig);
  const probe = join(src, '__screen-probe.tsx').replace(/\\/g, '/');
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile } = host;
  host.fileExists = (f) => f === probe || fileExists(f);
  host.readFile = (f) => (f === probe ? SCREEN : readFile(f));
  const program = ts.createProgram([probe], { ...options, noEmit: true, incremental: false }, host);
  const errors = ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
  assert.deepEqual(errors, [], 'a screen calling these functions must type-check');
}

/** Signing out does not reload the page, so the next account meets the same modules. */
async function accountsAreApart(load) {
  const store = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  };
  globalThis.localStorage = store();
  globalThis.sessionStorage = store();
  globalThis.window = { localStorage: globalThis.localStorage };
  const api = (name) => load(compile(join(src, `lib/api/${name}.ts`)));
  const { goalsApi } = api('goals');
  const { creatineApi } = api('supplements');
  const { homeApi } = api('home');
  const see = async () => ({
    removed: (await goalsApi.past()).data.some((g) => g.status === 'removed'),
    remindAt: (await creatineApi.reminder()).data.remindAt,
    welcome: (await homeApi.starter({})).data.welcome !== null,
  });
  const signIn = (token) => globalThis.localStorage.setItem('reprush_token', token);

  signIn('test');
  await goalsApi.end(1);
  await creatineApi.setReminder('08:30');
  await homeApi.collectStarter('welcome');
  const mine = { removed: true, remindAt: '08:30', welcome: false };
  assert.deepEqual(await see(), mine, 'an account keeps what it changed');
  signIn('maya');
  assert.deepEqual(await see(), { removed: false, remindAt: null, welcome: true }, 'the next account starts clean');
}

try {
  const load = createRequire(join(out, 'x.js'));
  for (const file of ['lib/ranks.ts', 'lib/api/ranks-fill.ts', 'lib/sample/goals.ts'])
    load(compile(join(src, file))).__selfcheck();
  screenTypeChecks();
  await accountsAreApart(load);
  console.log('strength answers ok');
} finally {
  rmSync(out, { recursive: true, force: true });
}
