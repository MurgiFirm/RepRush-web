'use client';
/**
 * The sunburst behind a win, and the win screen itself (the design's `rays` and
 * `win`). Rays belong to wins only.
 *
 * Load-bearing: text on rays is ink in every theme (chalk on `night`), so the
 * block redefines the theme's text colours for whatever is put inside it. A tap
 * on the page does nothing: only buttons move on.
 */
import { isValidElement, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { Tone } from '../types';
import { enter, land, pop } from '../base/motion';
import { Rep } from '../base/rep';
import { toneColor } from '../game/tiers';
import { useFootHeight } from './hooks';

type RayTone = Tone | 'orange' | 'grey' | 'night';

/** The design's own pairs: [ground, wedge]. Other tones are worked out from their colour. */
const PAIRS: Partial<Record<RayTone, [string, string]>> = {
  gold: ['#D9A514', '#F2C438'],
  silver: ['#8C97A2', '#A9B4BF'],
  diamond: ['#7C6BD6', '#8B8CF7'],
  orange: ['#FF8A1F', '#FFA04A'],
  night: ['#17151C', '#2A2632'],
  grey: ['#6B6675', '#7A7584'],
};

function shades(tone: RayTone): [string, string] {
  const own = PAIRS[tone];
  if (own) return own;
  const base = toneColor(tone as Tone);
  // Red gets darker wedges, the others lighter ones, as drawn.
  return [base, `color-mix(in srgb, ${base} 88%, ${tone === 'rush' ? 'black' : 'white'})`];
}

/** 14 wedges from the middle, 900 long. */
const WEDGES = Array.from({ length: 14 }, (_, i) => {
  const point = (a: number) => `${(900 * Math.cos(a)).toFixed(0)} ${(900 * Math.sin(a)).toFixed(0)}`;
  const a = (i * Math.PI) / 7;
  return `M0 0L${point(a)}L${point(a + Math.PI / 14)}Z`;
}).join('');

/** A block of rays with `children` centred on it. `full` fills the screen. */
export function Rays({ tone, children, full, height = 540 }: { tone: RayTone; children: ReactNode; full?: boolean; height?: number }) {
  const [ground, wedge] = shades(tone);
  const text = tone === 'night' ? 'var(--k-chalk)' : 'var(--k-ink)';
  return (
    <div
      className={cn('relative flex w-full shrink-0 flex-col overflow-hidden text-fg', full && 'flex-1')}
      style={{
        background: ground,
        minHeight: full ? '100dvh' : `min(${height}px, 64dvh)`,
        '--k-fg': text,
        '--k-mute': text,
      } as CSSProperties}
    >
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-[52%]">
        <svg
          width="1800"
          height="1800"
          viewBox="-900 -900 1800 1800"
          className="ks-rays k-loop absolute -left-[900px] -top-[900px] max-w-none"
        >
          <path fill={wedge} d={WEDGES} />
        </svg>
      </span>
      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 text-center">{children}</div>
    </div>
  );
}

/**
 * A win, as a whole screen: rays with `art`, then the title, `body` and `foot`.
 * `full` puts everything on the rays. `onSkip` shows "Skip" at the top right.
 */
export function Moment({
  tone, title, art, body, children, foot, full, onSkip,
}: {
  tone: RayTone;
  title: string;
  art: ReactNode;
  body?: ReactNode;
  children?: ReactNode;
  foot: ReactNode;
  full?: boolean;
  onSkip?: () => void;
}) {
  const footRef = useFootHeight();
  const words = (
    <div className="flex w-full flex-col items-center gap-2 px-5 text-center">
      <motion.h1 {...enter(2)} className="t-d1 ks-fit max-w-full [overflow-wrap:anywhere]">{title}</motion.h1>
      {body && <motion.div {...enter(3)} className="max-w-full text-mute [overflow-wrap:anywhere]">{body}</motion.div>}
      {children}
    </div>
  );
  // The button arrives last (MOTION.md).
  const actions = (
    <motion.div ref={footRef} {...enter(5)} className="ks-pad flex w-full shrink-0 flex-col gap-3 px-5 pt-5">
      {foot}
    </motion.div>
  );
  // Rep lands with a squash; a plate or medal pops (MOTION.md).
  const arrive = isValidElement(art) && art.type === Rep ? land() : pop();
  const picture = <motion.div {...arrive} className="flex max-w-full flex-col items-center gap-4">{art}</motion.div>;

  return (
    <div className="kit flex min-h-[100dvh] flex-col">
      <main id="main" className="relative mx-auto flex w-full max-w-[480px] flex-1 flex-col">
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className={cn('ks-skip absolute right-3 z-10 min-h-11 rounded-small px-3 font-black', full && tone !== 'night' ? 'text-ink' : 'text-chalk')}
          >
            Skip
          </button>
        )}
        {full ? (
          <Rays tone={tone} full>
            <div className="flex w-full flex-1 flex-col items-center justify-center gap-4 pt-12">
              {picture}
              {words}
            </div>
            {actions}
          </Rays>
        ) : (
          <>
            <Rays tone={tone}>{picture}</Rays>
            <div className="flex flex-1 flex-col items-center pt-5">{words}</div>
            {actions}
          </>
        )}
      </main>
    </div>
  );
}
