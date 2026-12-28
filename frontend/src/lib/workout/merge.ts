/**
 * The same workout on two phones (edge case 5): the newer plan wins whole, and
 * what was typed here survives on every row that still exists. Sets are not
 * merged here; the queue and `bind` own those.
 */
import type { LivePlan, WorkingCopy } from './types';

/** An edit stamp that is newer than `prev`, even in the same ms or after the clock went back. */
export const nextEdit = (prev: number | null | undefined, now: number) => Math.max(now, (prev ?? 0) + 1);

/** Two weights or rep counts that are the same once stored (to 10 g); a missing one only equals a missing one. */
export const sameNumber = (a: number | null | undefined, b: number | null | undefined) =>
  a == null || b == null ? a == null && b == null : Math.abs(a - b) < 0.005;

/** `changed` false means `copy` is returned as it was: nothing to write or announce. */
export function mergeRemote(copy: WorkingCopy, remotePlan: LivePlan | null | undefined, now: number): { copy: WorkingCopy; changed: boolean } {
  if (!Array.isArray(remotePlan?.exercises) || !((remotePlan.editedAt ?? 0) > (copy.plan.editedAt ?? 0))) {
    return { copy, changed: false };
  }
  const rows = new Set(remotePlan.exercises.flatMap((c) => c.sets.map((r) => r.uid)));
  return {
    changed: true,
    copy: {
      ...copy,
      plan: remotePlan,
      drafts: Object.fromEntries(Object.entries(copy.drafts).filter(([row]) => rows.has(row))),
      focus: copy.focus && rows.has(copy.focus.row) ? copy.focus : null,
      at: now,
    },
  };
}
