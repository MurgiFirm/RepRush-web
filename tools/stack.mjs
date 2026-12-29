/**
 * Starts, stops and reseeds one squad's app. `node tools/stack.mjs <cmd> <squad> [--prod]`
 *   up      build the backend if needed, start both servers, wait until they answer
 *   down    stop both servers
 *   reseed  stop the backend, rebuild the sample data, start it again
 *   status  say what is running
 *
 * Why it exists: the database lives in the backend's memory, so seeding under a
 * running backend is silently lost. Doing it here makes the safe order the only one.
 * Load-bearing fact: it kills by port and only ever the ports in SQUADS, because
 * other projects run on this computer. `--prod` serves the last `next build`.
 * Never build a frontend while its own dev server is up: both write `.next`.
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SQUADS = ['main', 'a', 'b', 'c', 'd', 'e', 'a2', 'a3', 'm'];
const [cmd, squad, ...flags] = process.argv.slice(2);
if (!SQUADS.includes(squad)) throw new Error(`squad must be one of ${SQUADS.join(' ')}`);
const n = SQUADS.indexOf(squad), web = 4100 + n * 10, api = web + 1;
const dir = join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), squad);
const logs = join(dir, 'tools/robot/out'); mkdirSync(logs, { recursive: true });

/** The process listening on a port, or null. */
const pidOn = (port) => {
  const out = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' });
  return out.split('\n').map((l) => l.trim().split(/\s+/)).find((c) => c[3] === 'LISTENING' && c[1].endsWith(`:${port}`))?.[4] ?? null;
};
const kill = (port) => { const p = pidOn(port); if (p) try { execFileSync('taskkill', ['/PID', p, '/T', '/F'], { stdio: 'ignore' }); } catch { /* already gone */ } };
const start = (cwd, args, log, env = {}) => { const f = openSync(join(logs, log), 'w'); spawn(process.execPath, args, { cwd, detached: true, windowsHide: true, stdio: ['ignore', f, f], env: { ...process.env, ...env } }).unref(); };
const answers = async (url, secs) => { for (const end = Date.now() + secs * 1000; Date.now() < end; await new Promise((r) => setTimeout(r, 400))) try { if ((await fetch(url)).status < 500) return true; } catch { /* not up yet */ } return false; };

async function backend() {
  if (!existsSync(join(dir, 'backend/dist/main.js')) || flags.includes('--build')) execFileSync(process.execPath, ['node_modules/@nestjs/cli/bin/nest.js', 'build'], { cwd: join(dir, 'backend'), stdio: 'inherit' });
  if (!existsSync(join(dir, 'backend/database/reprush.db'))) seed();
  if (!pidOn(api)) start(join(dir, 'backend'), ['dist/main.js'], 'backend.log');
  if (!(await answers(`http://localhost:${api}/api/auth/providers`, 40))) throw new Error(`backend did not start, see ${logs}/backend.log`);
}
const seed = () => execFileSync(process.execPath, ['dist/seed/dev-seed.js'], { cwd: join(dir, 'backend'), stdio: 'ignore' });

if (cmd === 'down') { kill(web); kill(api); }
else if (cmd === 'reseed') { kill(api); await new Promise((r) => setTimeout(r, 500)); seed(); await backend(); }
else if (cmd === 'up') {
  if (flags.includes('--build')) kill(api);
  await backend();
  if (!pidOn(web)) start(join(dir, 'frontend'), ['node_modules/next/dist/bin/next', flags.includes('--prod') ? 'start' : 'dev', '-p', String(web)], 'frontend.log');
  if (!(await answers(`http://localhost:${web}/login`, 90))) throw new Error(`frontend did not start, see ${logs}/frontend.log`);
} else if (cmd !== 'status') throw new Error('up | down | reseed | status');
console.log(`${squad}: web ${web} ${pidOn(web) ? 'up' : 'down'}, api ${api} ${pidOn(api) ? 'up' : 'down'}`);
