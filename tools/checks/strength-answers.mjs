/**
 * Runs the self-checks behind the Strength screens' answers.
 * `node tools/checks/strength-answers.mjs`
 *
 * Compiles the three files and whatever they import with the repo's own
 * `typescript` into a temp folder, then runs each `__selfcheck()`. Type-only
 * imports vanish when compiled, so no axios and no browser are needed.
 */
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
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText.replace(/require\("((?:\.|@\/)[^"]*)"\)/g, (_, spec) => {
    const base = spec.startsWith('@/') ? join(src, spec.slice(2)) : resolve(dirname(file), spec);
    const found = [`${base}.ts`, join(base, 'index.ts')].find(existsSync);
    if (!found) throw new Error(`unexpected import ${spec} in ${file}`);
    const rel = relative(dirname(target), compile(found)).replace(/\\/g, '/');
    return `require("${rel.startsWith('.') ? rel : `./${rel}`}")`;
  });
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, js);
  return target;
}

try {
  const load = createRequire(join(out, 'x.js'));
  for (const file of ['lib/ranks.ts', 'lib/api/ranks-fill.ts', 'lib/sample/goals.ts'])
    load(compile(join(src, file))).__selfcheck();
  console.log('strength answers ok');
} finally {
  rmSync(out, { recursive: true, force: true });
}
