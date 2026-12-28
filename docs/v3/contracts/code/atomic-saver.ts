/**
 * Writes the database file for sql.js, which hands over the whole database after every change.
 *
 * Two reasons not to let TypeORM write it. It writes over the file in place, so a power cut half way
 * leaves the Pi with no database; here a finished copy is renamed over the old one. And it writes once
 * per change; here changes that arrive during a write share the next one.
 * Every caller still waits until a file holding its change is on disk.
 */
import { mkdirSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export function atomicSaver(file: string) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  let latest: Uint8Array;
  let current: Promise<unknown> = Promise.resolve();
  let next: Promise<void> | null = null;

  return (data: Uint8Array): Promise<void> => {
    latest = data;
    if (!next) {
      next = current.then(async () => {
        next = null;
        await writeFile(tmp, latest);
        await swap(tmp, file);
      });
      current = next.catch(() => undefined);
    }
    return next;
  };
}

/** Windows refuses a rename while a virus scanner holds the file. The Pi never gets here twice. */
async function swap(from: string, to: string) {
  for (let left = 5; ; left--) {
    try { return await rename(from, to); } catch (err) {
      if (!left) throw err;
      await new Promise((r) => { setTimeout(r, 50); });
    }
  }
}
