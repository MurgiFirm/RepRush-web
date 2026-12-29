'use client';
/**
 * The anatomy figure, with any of its 21 muscles coloured live.
 *
 * Why it is built this way: the colour has to follow the shading of the drawn muscle, or it looks
 * like a sticker. The usual ways (canvas, mask, blend mode) cost a compositing layer per figure and
 * stutter in a feed. Here the *picture* does the work: over the muscles it is see-through and holds
 * only light and shade, so a flat outline underneath comes out shaded. See scripts/build-body-map.py.
 *
 * Order matters: colours, then picture, then the outline of the picked muscle.
 * Rejected: `body-muscles`, which v2 used. It is a different drawing and has fewer muscles.
 */
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useAuth } from '@/lib/auth-context';
import { MUSCLE_IDS, muscleLabel, type MuscleId } from '@/lib/muscles';
import type { Tier } from '@/lib/ranks';
import { cn } from '@/lib/utils';
import { FIGURES, type FigureView } from './body-map-data';

/** Tiers for ranks; main, helper and light for what a workout hits; fire and warm for recovery. */
export type BodyTone = Tier | 'main' | 'helper' | 'light' | 'fire' | 'warm';

/** Matches the resting body around it once the shading is on top. Not a design token: it is only right under this picture. */
const REST = '#787484';

/** The same in every theme, like the picture. Tier colours are the ones in docs/v3/DESIGN.md. */
const FILL: Record<BodyTone, string> = {
  unranked: REST,
  bronze: '#C8794A',
  silver: '#B8C2CC',
  gold: '#F2C438',
  platinum: '#3FD6B0',
  diamond: '#8B8CF7',
  champion: '#EE5CC4',
  titan: '#E33B3B',
  olympian: '#96E3FA',
  main: '#FF3B5C',
  helper: '#FF8099',
  light: '#FFB3C0',
  fire: '#FF8A1F',
  warm: '#FFB56B',
};

export interface BodyMapProps {
  side: 'front' | 'back' | 'both';
  /** px, 116 or more. The width follows from it. */
  height: number;
  /** A muscle left out is grey. */
  fills: Partial<Record<MuscleId, BodyTone>>;
  /** What the picture shows, in words: "Muscles worked: quads, glutes". Colour is never the only way to know. */
  label: string;
  /** Whose body. Pass it for anybody but the person logged in. */
  figure?: 'man' | 'woman';
  /** Makes the muscles tappable. */
  onPick?: (m: MuscleId) => void;
  /** With `onPick`: said after the name, "Quads, Gold II". Not called `valueOf`: every object already has one of those. */
  describe?: (m: MuscleId) => string;
  /** Drawn with an outline. */
  picked?: MuscleId | null;
  className?: string;
}

/** A thumb is wider than a neck. A tap that lands beside a muscle takes the nearest one within this many px. */
const REACH = 12;

function muscleAt(e: MouseEvent): MuscleId | null {
  const at = (x: number, y: number) => {
    const hit = document.elementFromPoint(x, y);
    return hit && e.currentTarget.contains(hit) ? (hit.getAttribute('data-muscle') as MuscleId | null) : null;
  };
  const direct = at(e.clientX, e.clientY);
  if (direct) return direct;
  for (const r of [REACH / 2, REACH])
    for (let a = 0; a < 8; a++) {
      const near = at(e.clientX + r * Math.cos((a * Math.PI) / 4), e.clientY + r * Math.sin((a * Math.PI) / 4));
      if (near) return near;
    }
  return null;
}

function Figure({ view, height, fills, outlined }: { view: FigureView; height: number; fills: BodyMapProps['fills']; outlined: MuscleId | null }) {
  const [ready, setReady] = useState(false);
  const { width: w, height: h, paths } = FIGURES[view];
  const width = Math.round((height * w) / h);
  const file = (tall: number) => `/body/${view}-${tall}.webp ${Math.round((tall * w) / h)}w`;
  const layer = 'absolute inset-0 h-full w-full';

  return (
    <span className="relative block shrink-0" style={{ width, height }}>
      {/* Hidden until the picture is there, so nobody sees flat shapes float without a body. */}
      <svg viewBox={`0 0 ${w} ${h}`} className={layer} style={{ opacity: ready ? 1 : 0 }} aria-hidden>
        {(Object.keys(paths) as MuscleId[]).map((m) => {
          const colour = FILL[fills[m] ?? 'unranked'] ?? REST;
          // The stroke closes the hairline gap the picture's soft edge would show.
          return <path key={m} data-muscle={m} d={paths[m]} fill={colour} stroke={colour} strokeWidth={2} strokeLinejoin="round" />;
        })}
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image would re-encode and lose the thin alpha */}
      <img
        // A cached picture can finish before React listens, so `complete` is read too.
        ref={(el) => {
          if (el?.complete && !ready) setReady(true);
          // Already failed: no broken-picture icon over the flat colours.
          if (el?.complete && !el.naturalWidth) el.style.visibility = 'hidden';
        }}
        src={`/body/${view}-480.webp`}
        srcSet={`${file(480)}, ${file(960)}`}
        sizes={`${width}px`}
        onLoad={(e) => {
          e.currentTarget.style.visibility = '';
          setReady(true);
        }}
        onError={(e) => {
          e.currentTarget.style.visibility = 'hidden'; // flat colours still say which muscles
          setReady(true);
        }}
        loading="lazy"
        decoding="async"
        draggable={false}
        alt=""
        className={cn(layer, 'pointer-events-none select-none')}
      />
      {outlined && paths[outlined] && (
        <svg viewBox={`0 0 ${w} ${h}`} className={cn(layer, 'pointer-events-none')} aria-hidden>
          <path d={paths[outlined]} fill="none" stroke="currentColor" strokeWidth={6} strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export function BodyMap({ side, height, fills, label, figure, onPick, describe, picked = null, className }: BodyMapProps) {
  const { user } = useAuth();
  const [focused, setFocused] = useState<MuscleId | null>(null);
  const who = figure ?? (user?.sex === 'female' ? 'woman' : 'man');
  const views = (side === 'both' ? ['front', 'back'] : [side]).map((s) => `${who === 'woman' ? 'f' : 'm'}-${s}` as FigureView);
  const drawn = (
    <span
      className={cn('flex justify-center', onPick && 'cursor-pointer')}
      style={{ gap: Math.round(height * 0.04) }}
      aria-hidden
      onClick={
        onPick &&
        ((e) => {
          const m = muscleAt(e);
          if (m) onPick(m);
        })
      }
    >
      {views.map((v) => (
        <Figure key={v} view={v} height={height} fills={fills} outlined={focused ?? picked} />
      ))}
    </span>
  );

  if (!onPick)
    return (
      <span role="img" aria-label={label} className={cn('block', className)}>
        {drawn}
      </span>
    );

  return (
    <div role="group" aria-label={label} className={cn('relative text-fg', className)}>
      {drawn}
      {/* The way in without a finger: one real button per muscle on show, top to bottom as in MUSCLES. */}
      <span className="sr-only">
        {MUSCLE_IDS.filter((m) => views.some((v) => FIGURES[v].paths[m])).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={picked === m}
            onFocus={() => setFocused(m)}
            onBlur={() => setFocused(null)}
            onClick={() => onPick(m)}
          >
            {describe ? `${muscleLabel(m)}, ${describe(m)}` : muscleLabel(m)}
          </button>
        ))}
      </span>
    </div>
  );
}

/** The smallest the drawing still reads at. */
const MIN_HEIGHT = 116;

/** The largest whole height, `max` at most and never under MIN_HEIGHT, at which these figures and their gaps fit in `space` px. */
function fitHeight(space: number, views: FigureView[], max: number): number {
  // Rounded exactly as Figure and BodyMap round, or the answer is a pixel too wide.
  const wide = (tall: number) =>
    views.reduce((sum, v) => sum + Math.round((tall * FIGURES[v].width) / FIGURES[v].height), (views.length - 1) * Math.round(tall * 0.04));
  let tall = Math.floor(max);
  while (tall > MIN_HEIGHT && wide(tall) > space) tall--;
  return Math.max(tall, MIN_HEIGHT);
}

/** BodyMap at `height`, or as much smaller as the space it is given asks for. Never under 116. */
export function BodyFit(props: BodyMapProps) {
  const { user } = useAuth();
  const box = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);

  useLayoutEffect(() => {
    const el = box.current!;
    // A hidden box is 0 wide; keep the last real width instead of shrinking to the minimum.
    const measure = () => el.clientWidth && setSpace(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const who = props.figure ?? (user?.sex === 'female' ? 'woman' : 'man');
  const views = (props.side === 'both' ? ['front', 'back'] : [props.side]).map((s) => `${who === 'woman' ? 'f' : 'm'}-${s}` as FigureView);

  return (
    <div ref={box} className="block w-full min-w-0">
      {space ? <BodyMap {...props} height={fitHeight(space, views, props.height)} /> : <div style={{ height: props.height }} />}
    </div>
  );
}

/** Throws if `BodyFit` would pick a height that overflows, wastes room or goes under the minimum. */
export function __selfcheck(): void {
  const pair: FigureView[] = ['m-front', 'm-back'];
  const check = (ok: boolean, what: string) => {
    if (!ok) throw new Error(`body-map: ${what}`);
  };
  check(fitHeight(1000, pair, 296) === 296, 'room to spare keeps the asked height');
  const narrow = fitHeight(280, pair, 296);
  check(narrow < 296 && narrow > MIN_HEIGHT, 'a narrow box shrinks');
  check(fitHeight(10, pair, 296) === MIN_HEIGHT, 'never under the minimum');
  check(fitHeight(1000, pair, 50) === MIN_HEIGHT, 'a small ask is raised to the minimum');
}
