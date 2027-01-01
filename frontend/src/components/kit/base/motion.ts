/**
 * The kit's named movements: spread one on a `motion.*` element.
 *
 * Why here: durations and springs belong in one place, not in screens.
 * Load-bearing: with less motion the start values stay and only the time goes to
 * zero, so the server's markup and the phone's agree and nothing is missing.
 */
import { getPrefs } from '@/lib/feedback';

/** True when the phone asks for less motion, the person's setting does, or the kit page's switch does. */
export function lessMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    (getPrefs() as { lessMotion?: boolean }).lessMotion === true ||
    document.documentElement.dataset.less === '1'
  );
}

const over = <T extends object>(t: T) => (lessMotion() ? { duration: 0, delay: 0 } : t);

/** A page or a row arriving; rows are staggered, the first six only. */
export const enter = (i = 0) => ({
  initial: { y: 10, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  transition: over({ duration: 0.22, delay: 0.04 * Math.min(i, 5) }),
});

/** A plate, medal or tick. */
export const pop = () => ({
  initial: { scale: 0.6 },
  animate: { scale: 1 },
  transition: over({ type: 'spring' as const, stiffness: 300, damping: 24 }),
});

/** Rep dropping in on a win, with a squash from her feet. */
export const land = () => ({
  initial: { y: -40, scaleY: 1 },
  animate: { y: [-40, 0, 0, 0], scaleY: [1, 1, 0.92, 1] },
  transition: over({ duration: 0.45, times: [0, 0.6, 0.8, 1] }),
  style: { originY: 1 },
});

/** A sheet coming up from the bottom. */
export const rise = () => ({
  initial: { y: '100%' },
  animate: { y: 0 },
  exit: { y: '100%' },
  transition: over({ duration: 0.28, ease: [0.32, 0.72, 0, 1] as const }),
});

export const fade = () => ({
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: over({ duration: 0.18 }),
});
