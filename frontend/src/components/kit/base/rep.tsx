'use client';
/**
 * Rep, the mascot: a single picture, or the six-frame lifting loop.
 *
 * Load-bearing: `SIZES` holds every file's pixel size so the box is reserved
 * before the picture arrives. A new or recut picture in public/rep needs its
 * row changed. The loop is CSS only (kit.css): no timers, and one still frame
 * with less motion.
 */
import type { Lifter, Pose } from '../types';

/** Width and height of each file in public/rep. `av-*` are the player lifters. */
export const SIZES: Record<Pose | `av-${Lifter}`, readonly [number, number]> = {
  'av-dev': [347, 338], 'av-leo': [358, 349], 'av-mara': [322, 342],
  'av-nia': [330, 336], 'av-omar': [380, 338], 'av-yuki': [318, 361],
  cheer: [256, 332], clipboard: [226, 367], drink: [279, 370], fire: [296, 368],
  flex: [243, 370], idle: [206, 370], point: [286, 368], run: [310, 362],
  sad: [223, 347], sleep: [333, 354], trophy: [238, 386], wave: [213, 370],
  'face-grit': [325, 350], 'face-laugh': [324, 350], 'face-shock': [323, 350],
  'face-sleepy': [324, 349], 'face-smirk': [325, 350], 'face-wink': [326, 349],
  'lift-1': [308, 366], 'lift-2': [308, 366], 'lift-3': [308, 366],
  'lift-4': [308, 366], 'lift-5': [308, 366], 'lift-6': [308, 366],
};

const widthAt = (name: keyof typeof SIZES, height: number) =>
  Math.round((height * SIZES[name][0]) / SIZES[name][1]);

/** Decorative for screen readers. Full poses from 100 px, faces below that, never under 48. */
export function Rep({ pose, height, eager }: { pose: Pose; height: number; eager?: boolean }) {
  if (process.env.NODE_ENV !== 'production' && (height < 48 || (height < 100 && !pose.startsWith('face-'))))
    console.warn(`Rep "${pose}" at ${height}px: full poses need 100, faces 48.`);
  const width = widthAt(pose, height);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/rep/${pose}.webp`}
      alt=""
      aria-hidden
      width={width}
      height={height}
      // Preflight gives images `height: auto; max-width: 100%`, which would let a tight row shrink her.
      style={{ width, height, maxWidth: 'none' }}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className="shrink-0 select-none"
    />
  );
}

export function RepLifting({ height }: { height: number }) {
  const width = widthAt('lift-1', height);
  return (
    <span className="relative block shrink-0" style={{ width, height }} aria-hidden>
      {([1, 2, 3, 4, 5, 6] as const).map((n) => (
        <span key={n} className={`k-lift k-lift-${n} k-loop absolute inset-0`}>
          <Rep pose={`lift-${n}`} height={height} />
        </span>
      ))}
    </span>
  );
}
