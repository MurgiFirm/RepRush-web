/**
 * Runs the game kit's formatters, and the unit constants they stand on, in three
 * time zones. `node tools/checks/kit-game.mjs`, no server needed.
 *
 * Why three zones: "today" and "yesterday" break on the days clocks change, and
 * this computer's own zone never sees one. The script starts itself once per
 * zone, because `TZ` is read when node starts.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ZONES = ['Asia/Dhaka', 'America/New_York', 'Pacific/Auckland'];
const self = fileURLToPath(import.meta.url);
const root = resolve(dirname(self), '../..');

if (!process.env.KIT_GAME_ZONE) {
  for (const zone of ZONES)
    execFileSync(process.execPath, [self], { env: { ...process.env, TZ: zone, KIT_GAME_ZONE: zone }, stdio: 'inherit' });
  console.log(`game ok (${ZONES.length} time zones)`);
} else {
  const zone = process.env.KIT_GAME_ZONE;
  assert.equal(Intl.DateTimeFormat().resolvedOptions().timeZone, zone, 'node took the time zone');
  // Proof the zone is live: New York's 8 March 2026 has 23 hours and 1 November has 25.
  if (zone === 'America/New_York') {
    assert.equal((new Date(2026, 2, 9) - new Date(2026, 2, 8)) / 3_600_000, 23);
    assert.equal((new Date(2026, 10, 2) - new Date(2026, 10, 1)) / 3_600_000, 25);
  }

  const src = join(root, 'frontend/src');
  const require = createRequire(join(root, 'frontend/package.json'));
  const ts = require('typescript');
  const loaded = new Map();
  const load = (file) => {
    if (loaded.has(file)) return loaded.get(file);
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const mod = { exports: {} };
    loaded.set(file, mod.exports);
    const need = (id) =>
      id.startsWith('@/') ? load(join(src, `${id.slice(2)}.ts`))
        : id.startsWith('.') ? load(join(dirname(file), `${id}.ts`))
          : require(id);
    new Function('require', 'module', 'exports', js)(need, mod, mod.exports);
    return mod.exports;
  };

  assert.equal(load(join(src, 'components/kit/game/format.ts')).__selfcheck(), 'format ok');
  load(join(src, 'lib/units.ts')).__selfcheck();
  console.log(`  ${zone} ok`);
}
