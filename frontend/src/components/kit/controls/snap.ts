/**
 * The two movements the controls need that `base/motion` lacks (MOTION.md).
 *
 * Load-bearing: with less motion only the time goes to zero, so the end state is
 * always what is shown.
 */
import { lessMotion } from '../base/motion';

/** A sliding pill, thumb or knob. */
export const snap = () =>
  lessMotion() ? { duration: 0 } : { type: 'spring' as const, stiffness: 420, damping: 34 };

/** A number ticking over. */
export const tick = () => (lessMotion() ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' as const });
