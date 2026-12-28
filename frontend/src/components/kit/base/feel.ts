/**
 * Haptics by meaning, so screens never pick a number of milliseconds.
 *
 * Load-bearing: `haptic()` already obeys the person's Vibration switch.
 */
import { haptic } from '@/lib/feedback';

const PATTERNS = {
  tick: 10,
  commit: 25,
  /** Rank up only. */
  rankup: [40, 60, 80],
  /** Refused. */
  no: [20, 40, 20],
};

export function feel(kind: keyof typeof PATTERNS): void {
  haptic(PATTERNS[kind]);
}
