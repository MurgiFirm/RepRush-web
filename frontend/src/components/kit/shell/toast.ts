/**
 * The one short message over the page.
 *
 * shortcut: P1-A1 only keeps the last message; nothing draws it until P1-A3
 * fills `Overlays`. No screen may rely on a toast being seen before then.
 */
export type ToastMessage = { text: string; undo?: () => void; bad?: boolean };

let current: ToastMessage | null = null;

export function toast(text: string, opts?: { undo?: () => void; bad?: boolean }): void {
  current = { text, ...opts };
}

/** The waiting message, for whatever draws toasts. */
export const currentToast = (): ToastMessage | null => current;
