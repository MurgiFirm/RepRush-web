/**
 * Runs the self-checks of the kit controls' pure logic. `node tools/checks/kit-controls.mjs`
 *
 * Why it exists: the number and letter rules are what a type check cannot see.
 * Needs no server: it only compiles the two files with the frontend's TypeScript.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ts = createRequire(join(root, 'frontend/package.json'))('typescript');

for (const name of ['number', 'text']) {
  const source = readFileSync(join(root, `frontend/src/components/kit/controls/${name}.ts`), 'utf8');
  const mod = { exports: {} };
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('module', 'exports', js)(mod, mod.exports);
  console.log(mod.exports.__selfcheck());
}
console.log('controls ok');
