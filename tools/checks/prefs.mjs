/**
 * Runs the self-check in `frontend/src/lib/prefs-shape.ts`: `node tools/checks/prefs.mjs`,
 * under a second. Why it exists: a wrong default or a check that lets a bad value
 * through shows on every screen at once.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js = ts.transpileModule(readFileSync(new URL('../../frontend/src/lib/prefs-shape.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: 'ESNext', target: 'ES2020' },
}).outputText;
const { __selfcheck } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
console.log(__selfcheck());
