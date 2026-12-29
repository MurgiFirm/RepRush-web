/**
 * Runs the self-check in `frontend/src/lib/health.ts`: `node tools/checks/health.mjs`,
 * under a second. Why it exists: a wrong streak or a lost queued bodyweight looks right until someone
 * compares it with what they did.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js = ts.transpileModule(readFileSync(new URL('../../frontend/src/lib/health.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: 'ESNext', target: 'ES2020' },
}).outputText;
const { __selfcheck } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
console.log(__selfcheck());
