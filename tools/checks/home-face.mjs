/** Runs Home's face rules and lines: `node tools/checks/home-face.mjs`. */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '../../frontend/src');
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
console.log(load(join(src, 'components/strength/home-face.ts')).__selfcheck());
