/**
 * The small drawings that sit in a line of text: streak flame, Spark, a Spark
 * amount, and Rep's speech.
 *
 * Load-bearing: one bubble per screen, two short lines at most (DESIGN.md).
 * The flame and spark keep their own colours in every theme.
 */
import type { ReactNode } from 'react';
import type { Pose } from '../types';
import { FLAME, FLAME_CORE, SPARK } from './icon-paths';
import { Rep } from './rep';

export function Flame({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden>
      <path fill="#FF8A1F" stroke="#17151C" strokeWidth={1.4} strokeLinejoin="round" d={FLAME} />
      {/* The yellow core turns to mud when tiny. */}
      {size > 17 && <path fill="#FFD166" d={FLAME_CORE} />}
    </svg>
  );
}

/** Spark, the currency. */
export function Spark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0" aria-hidden>
      <path fill="#FFD166" stroke="#17151C" strokeWidth={1.5} d={SPARK} />
    </svg>
  );
}

export function Money({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap font-black tabular-nums">
      <Spark />
      {amount.toLocaleString('en-US')}
      <span className="sr-only"> Spark</span>
    </span>
  );
}

/** `side` is where the speaker stands; the tail points there. */
export function Bubble({ children, side = 'left' }: { children: ReactNode; side?: 'left' | 'right' | 'none' }) {
  const tail = (d: string) => (
    <svg width="12" height="20" viewBox="0 0 12 20" className="shrink-0 text-bubble" aria-hidden>
      <path fill="currentColor" d={d} />
    </svg>
  );
  return (
    <div className="flex min-w-0 flex-1 items-center">
      {side === 'left' && tail('M12 0V20L0 12z')}
      <div className="min-w-0 flex-1 rounded-card bg-bubble px-4 py-3 text-base font-bold leading-snug text-bubble-text [overflow-wrap:anywhere]">
        {children}
      </div>
      {side === 'right' && tail('M0 0V20L12 12z')}
    </div>
  );
}

export function Say({ pose, children, height = 104 }: { pose: Pose; children: ReactNode; height?: number }) {
  return (
    <div className="flex items-center gap-2">
      <Rep pose={pose} height={height} />
      <Bubble>{children}</Bubble>
    </div>
  );
}
