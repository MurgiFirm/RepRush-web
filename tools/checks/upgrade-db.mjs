/**
 * Proves an existing database survives the new schema: `node tools/checks/upgrade-db.mjs <old.db>`
 *
 * TypeORM rebuilds a SQLite table whenever a column is added, copying every row.
 * This opens a copy of an old database with the current entities and compares each
 * old table: same rows, same values in every old column. The given file is not changed.
 * Load-bearing: it runs only the schema step, not the app, so boot jobs cannot add rows.
 */
import { createRequire } from 'node:module';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backend = join(dirname(fileURLToPath(import.meta.url)), '../../backend');
const require = createRequire(join(backend, 'package.json'));
require('reflect-metadata');
const { DataSource } = require('typeorm');
const SQL = await require('sql.js')();
const old = resolve(process.argv[2] ?? '');
const dir = mkdtempSync(join(tmpdir(), 'upgrade-')), copy = join(dir, 'copy.db');
copyFileSync(old, copy);

const dump = (file) => {
  const db = new SQL.Database(readFileSync(file)), out = {};
  for (const [name] of db.exec(`select name from sqlite_master where type='table' and name not like 'sqlite_%'`)[0].values) {
    const cols = db.exec(`pragma table_info("${name}")`)[0].values.map((c) => c[1]);
    out[name] = { cols, rows: db.exec(`select * from "${name}" order by 1`)[0]?.values ?? [] };
  }
  return out;
};
const before = dump(old);
const ds = new DataSource({ type: 'sqljs', location: copy, autoSave: true, synchronize: true, entities: [join(backend, 'dist/**/*.entity.js').replace(/\\/g, '/')] });
await ds.initialize(); await ds.destroy();
const after = dump(copy); rmSync(dir, { recursive: true, force: true });

let bad = 0, rows = 0, added = [];
for (const [t, a] of Object.entries(before)) {
  const b = after[t]; if (!b) { bad++; console.log('FAIL table gone:', t); continue; }
  const lost = a.cols.filter((c) => !b.cols.includes(c)); if (lost.length) { bad++; console.log('FAIL columns gone:', t, lost); continue; }
  const at = a.cols.map((c) => b.cols.indexOf(c));
  const same = JSON.stringify(a.rows) === JSON.stringify(b.rows.map((r) => at.map((i) => r[i])));
  if (!same) { bad++; console.log('FAIL rows differ:', t, a.rows.length, b.rows.length); }
  rows += a.rows.length; added.push(...b.cols.filter((c) => !a.cols.includes(c)).map((c) => `${t}.${c}`));
}
const tables = Object.keys(after).filter((t) => !before[t]);
console.log(`${bad ? 'FAILED' : 'ok'}: ${rows} rows in ${Object.keys(before).length} tables compared. New tables: ${tables.join(', ') || 'none'}. New columns: ${added.join(', ') || 'none'}`);
process.exit(bad ? 1 : 0);
