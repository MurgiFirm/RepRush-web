/**
 * Runs the self-check in `frontend/src/lib/profile-cards.ts`: `node tools/checks/profile.mjs`,
 * under a second. Why it exists: a wrong week row or medal pick looks right until someone checks
 * their own history against it.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const ts = createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js = ts.transpileModule(readFileSync(new URL('../../frontend/src/lib/profile-cards.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: 'ESNext', target: 'ES2020' },
}).outputText;
const { __selfcheck } = await import(`data:text/javascript,${encodeURIComponent(js)}`);
console.log(__selfcheck());
