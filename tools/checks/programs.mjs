/**
 * Every lift in the sample programs is a name the catalogue has, and every day
 * has lifts: `node tools/checks/programs.mjs`, under a second. Why it exists: a
 * misspelt name would be left out of the routine someone adds, without a word.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js = ts.transpileModule(readFileSync(new URL('../../frontend/src/lib/sample/programs.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: 'ESNext', target: 'ES2020' },
}).outputText;
const { SAMPLE_PROGRAMS } = await import(`data:text/javascript,${encodeURIComponent(js)}`);

const file = JSON.parse(readFileSync(new URL('../../backend/data/exercises.json', import.meta.url), 'utf8'));
const names = new Set((Array.isArray(file) ? file : file.exercises).map((x) => x.name.toLowerCase()));

const wrong = [];
for (const p of SAMPLE_PROGRAMS)
  for (const d of p.days) {
    if (!d.lifts.length) wrong.push(`${p.name}, ${d.name}: no lifts`);
    for (const [name] of d.lifts) if (!names.has(name.toLowerCase())) wrong.push(`${p.name}, ${d.name}: ${name}`);
  }
if (wrong.length) throw new Error(`programs:\n${wrong.join('\n')}`);
console.log('programs ok');
