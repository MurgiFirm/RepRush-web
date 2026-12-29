/**
 * The queue of questions behind `ask()`. `<Overlays/>` draws the first one.
 *
 * Why the history entry is added here and not by the dialog: the answer must not
 * reach the caller until that entry is gone, or the caller's next move would be
 * undone by it.
 * Load-bearing: each question resolves exactly once; a second tap finds it gone.
 */
import type { Pose } from '../types';
import { openLayer, settled } from './history';

export type AskOptions = {
  pose?: Pose;
  title: string;
  body?: string;
  yes: string;
  no: string;
  /** The `yes` destroys something: it turns quiet and `no` turns red. */
  danger?: boolean;
  third?: string;
};
export type Answer = 'yes' | 'no' | 'third';
export type Question = AskOptions & { id: number; resolve: (a: Answer) => void; release?: () => void };

const queue: Question[] = [];
const listeners = new Set<() => void>();
let ids = 0;

function show() {
  const q = queue[0];
  if (q) q.release = openLayer({ close: () => answer(q.id, 'no'), dirty: () => false });
}

/** Resolves `'no'` on any dismissal: Back, Esc or a tap outside. */
export function ask(options: AskOptions): Promise<Answer> {
  return new Promise((resolve) => {
    queue.push({ ...options, id: ++ids, resolve });
    if (queue.length === 1) show();
    listeners.forEach((l) => l());
  });
}

export function answer(id: number, a: Answer): void {
  const q = queue[0];
  if (!q || q.id !== id) return;
  queue.shift();
  // Before releasing, so one question after another is no history move.
  show();
  q.release?.();
  listeners.forEach((l) => l());
  void settled().then(() => q.resolve(a));
}

export const currentQuestion = (): Question | null => queue[0] ?? null;

export function onQuestion(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
