/**
 * The one short message over the page. `<Overlays/>` draws it.
 *
 * Load-bearing: there is only ever one; a new one replaces the old, and `id`
 * changes so its time starts again. Never the only sign that something failed.
 */
export type ToastMessage = { id: number; text: string; undo?: () => void; bad?: boolean };

let current: ToastMessage | null = null;
let ids = 0;
const listeners = new Set<() => void>();
const set = (next: ToastMessage | null) => {
  current = next;
  listeners.forEach((l) => l());
};

/** 4 s on screen, 5 s with Undo. `bad` is read out at once. */
export function toast(text: string, opts?: { undo?: () => void; bad?: boolean }): void {
  set({ id: ++ids, text, ...opts });
}

/** Puts away the message with this id, unless a newer one took its place. */
export function dismissToast(id: number): void {
  if (current?.id === id) set(null);
}

/** The waiting message, for whatever draws toasts. */
export const currentToast = (): ToastMessage | null => current;

export function onToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
