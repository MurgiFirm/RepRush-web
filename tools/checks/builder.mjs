/**
 * Runs the self-check in `frontend/src/lib/workout/build-plan.ts`: `node tools/checks/builder.mjs`,
 * under a second. Why it exists: a lift dropped or a number copied onto the wrong row
 * here ends up in a real workout.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js = ts.transpileModule(readFileSync(new URL('../../frontend/src/lib/workout/build-plan.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: 'ESNext', target: 'ES2020' },
}).outputText;
const { __selfcheck } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
console.log(__selfcheck());
