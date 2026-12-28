/**
 * A labelled progress bar.
 *
 * Load-bearing: `value` is 0 to 100 and anything else is clamped, so a ratio
 * that divided by zero draws an empty bar and not a broken one.
 */
import type { Tone } from '../types';
import { toneColor } from './tiers';
import { cn } from '@/lib/utils';

const HEIGHTS = { small: 'h-1.5', normal: 'h-3', big: 'h-4' };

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
      className={cn('w-full overflow-hidden rounded-full bg-raise', HEIGHTS[size])}
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${v}%`, backgroundColor: toneColor(tone) }}
      />
    </div>
  );
}
