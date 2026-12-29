'use client';
/**
 * A labelled progress bar.
 *
 * Load-bearing: `value` is 0 to 100 and anything else is clamped, so a ratio
 * that divided by zero draws an empty bar and not a broken one. It fills with a
 * transform (MOTION.md `fill`), never a width.
 */
import type { Tone } from '../types';
import { Track } from './anim';
import { toneColor } from './tiers';

/** In rem, so a bar grows with the text beside it. */
const HEIGHTS = { small: '0.375rem', normal: '0.75rem', big: '1rem' };

export function Progress({
  value, label, tone = 'rush', size = 'normal',
}: {
  value: number;
  label: string;
  tone?: Tone;
  size?: 'big' | 'normal' | 'small';
}) {
  const v = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className="w-full"
    >
      <Track id={label} value={v} color={toneColor(tone)} height={HEIGHTS[size]} />
    </div>
  );
}
