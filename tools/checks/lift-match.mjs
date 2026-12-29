/** Searching and matching lifts, over the real catalogue: `node tools/checks/lift-match.mjs`. */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../frontend/src');
const require_ = createRequire(join(src, '../package.json'));
const ts = require_('typescript');
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const js = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const req = (spec) => {
    const base = resolve(dirname(file), spec);
    const found = [`${base}.ts`, join(base, 'index.ts')].find(existsSync);
    if (!found) throw new Error(`cannot find ${spec} from ${file}`);
    return load(found);
  };
  new Function('require', 'module', 'exports', js)(req, module, module.exports);
  return module.exports;
}
const { exercises } = JSON.parse(readFileSync(resolve(here, '../../backend/data/exercises.json'), 'utf8'));
console.log(load(join(src, 'lib/workout/match.ts')).__selfcheck(exercises));
