'use client';
/**
 * The set table: a head and one row per set, on one shared grid (game.css).
 *
 * Why the row keeps no copy of "done": another phone can tick or un-tick a set,
 * and the row must show what `state` says (case 5).
 *
 * Load-bearing: the swipe is hand-written so that vertical scrolling always
 * wins (`touch-action: pan-y`, and a mostly-vertical move is let go).
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { animate, motion, useMotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';
import { feel } from '../base/feel';
import { Icon } from '../base/icon';
import { enter, lessMotion, pop } from '../base/motion';
import { PopOn } from './anim';
import { useFormat } from './use-format';

/** The column names. `unit` is "kg" or "lb"; `weightless` drops that column. Cells name themselves, so this is eyes only. */
export function SetHead({ unit, weightless }: { unit: string; weightless?: boolean }) {
  return (
    <div className="kg-sets" aria-hidden>
      <div className={cn('kg-grid kg-head text-center font-bold text-mute', weightless && 'kg-weightless')}>
        <span className="kg-n">Set</span>
        <span className="kg-last">Last</span>
        {!weightless && <span className="kg-w">{unit}</span>}
        <span className="kg-r">Reps</span>
        <span className="kg-t">Done</span>
      </div>
    </div>
  );
}

/** Width of the "Remove" button that slides in. */
const REMOVE = 96;
const SPRING = { type: 'spring', stiffness: 420, damping: 34 } as const;

export type SetRowProps = {
  n: number | 'W';
  /** Shown as given: "110 × 3". */
  last?: string;
  weight: string;
  reps: string;
  state: 'todo' | 'active' | 'done';
  /** Which cell the keypad is on, when `state` is active. */
  cell?: 'weight' | 'reps';
  weightless?: boolean;
  onCell: (c: 'weight' | 'reps') => void;
  /** Once per tap. The row changes only when `state` does. */
  onTick: () => void;
  /** Gives swipe, the number's button and the Delete key. The caller shows Undo. */
  onRemove?: () => void;
};

export function SetRow({ n, last, weight, reps, state, cell, weightless, onCell, onTick, onRemove }: SetRowProps) {
  const { unit } = useFormat();
  const done = state === 'done';
  const name = n === 'W' ? 'warm-up set' : `set ${n}`;
  const Name = n === 'W' ? 'Warm-up set' : `Set ${n}`;

  // Not a copy of the state: only whether it turned on while we watched, for the flourish.
  const [was, setWas] = useState(state);
  const [fresh, setFresh] = useState(false);
  if (was !== state) {
    setWas(state);
    setFresh(state === 'done');
  }

  const ring = useId();
  const x = useMotionValue(0);
  const box = useRef<HTMLDivElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; base: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  const going = useRef(false);
  const focusRemove = useRef(false);
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const showing = open || moving;

  const settle = (next: boolean) => {
    setOpen(next);
    if (next) setMoving(true);
    const to = next ? -REMOVE : 0;
    const rest = () => !next && setMoving(false);
    if (lessMotion()) {
      x.set(to);
      rest();
    } else void animate(x, to, SPRING).then(rest);
  };

  const remove = () => {
    if (!onRemove || going.current) return;
    going.current = true;
    feel('commit');
    const finish = () => {
      onRemove();
      // Still here: the caller kept the row, so put it back.
      going.current = false;
      x.set(0);
      setOpen(false);
      setMoving(false);
    };
    if (lessMotion()) finish();
    else void animate(x, -(box.current?.offsetWidth ?? 360), { duration: 0.18, ease: 'easeIn' }).then(finish);
  };

  useEffect(() => {
    if (open && focusRemove.current) removeButton.current?.focus({ preventScroll: true });
    focusRemove.current = false;
  }, [open]);

  const swipe = onRemove && {
    onPointerDown: (e: PointerEvent) => {
      if (e.button === 0 && !going.current) drag.current = { x: e.clientX, y: e.clientY, base: x.get(), on: false };
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (e.buttons === 0) return void (drag.current = null);
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) return void (drag.current = null);
        if (Math.abs(dx) < 8) return;
        d.on = true;
        dragged.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setMoving(true);
      }
      x.set(Math.min(0, d.base + dx));
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      if (!d?.on) return;
      // The click that ends a drag arrives before this runs.
      setTimeout(() => (dragged.current = false));
      if (-x.get() > (box.current?.offsetWidth ?? Infinity) * 0.4) remove();
      else settle(false);
    },
    onPointerCancel: () => {
      if (drag.current?.on) settle(false);
      drag.current = null;
      dragged.current = false;
    },
    onClickCapture: (e: MouseEvent) => {
      if (!dragged.current) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  const keys = (e: KeyboardEvent) => {
    if (!onRemove) return;
    if (e.key === 'Delete') {
      e.preventDefault();
      focusRemove.current = true;
      settle(true);
    } else if (e.key === 'Escape' && open) settle(false);
  };

  const field = (c: 'weight' | 'reps', text: string, label: string) => (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        feel('tick');
        onCell(c);
      }}
      className={cn(
        'kg-cell relative flex min-h-11 items-center justify-center rounded-small font-black',
        c === 'weight' ? 'kg-w' : 'kg-r',
        !done && 'bg-raise',
      )}
    >
      {state === 'active' && cell === c && (
        <motion.span layoutId={ring} transition={SPRING} className="pointer-events-none absolute inset-0 rounded-small border-[3px] border-rush" />
      )}
      <PopOn k={text}>{text}</PopOn>
    </button>
  );

  const number = <span className={n === 'W' ? 'text-mute' : undefined}>{n}</span>;

  const arrive = enter();

  return (
    <motion.div
      ref={box}
      // A new row slides in, and rows below close the gap when one goes.
      initial={arrive.initial}
      animate={arrive.animate}
      layout="position"
      transition={{ ...arrive.transition, layout: SPRING }}
      onKeyDown={keys}
      onBlur={(e) => open && !box.current?.contains(e.relatedTarget) && settle(false)}
      // `clip`, not `hidden`: focusing the button must not scroll the row.
      className={cn('kg-sets relative rounded-btn', showing && 'overflow-clip')}
    >
      <motion.div {...swipe} style={{ x, touchAction: onRemove ? 'pan-y' : undefined }} className="relative select-none">
        <span aria-hidden className={cn('kg-fade absolute inset-0 rounded-btn bg-done-bg', done ? 'opacity-100' : 'opacity-0')} />
        <div className={cn('kg-grid relative text-center', weightless && 'kg-weightless')}>
          {onRemove ? (
            <button
              type="button"
              aria-label={`${Name}, remove options`}
              aria-expanded={open}
              onClick={() => settle(!open)}
              // 26 px wide on the design; the pseudo-element makes the target 44.
              className="kg-n kg-cell relative min-h-11 font-black after:absolute after:inset-y-0 after:-inset-x-[9px]"
            >
              {number}
            </button>
          ) : (
            <span className="kg-n kg-cell font-black">
              <span className="sr-only">{n === 'W' ? 'Warm-up ' : 'Set '}</span>
              {number}
            </span>
          )}
          <span className="kg-last text-mute">
            <span className="sr-only">Last time </span>
            {last ?? '–'}
          </span>
          {!weightless && field('weight', weight, `Weight, ${name}, ${weight ? `${weight} ${unit}` : 'empty'}`)}
          {field('reps', reps, `Reps, ${name}, ${reps || 'empty'}`)}
          <button
            type="button"
            aria-label={done ? `Undo ${name}` : `Mark ${name} done`}
            aria-pressed={done}
            onClick={() => {
              feel(done ? 'tick' : 'commit');
              onTick();
            }}
            className={cn(
              'kg-t k-press relative flex h-[44px] w-[44px] items-center justify-center justify-self-center rounded-small border-2',
              done ? 'border-done bg-done text-ink' : 'border-line text-mute',
            )}
          >
            <motion.span key={String(done)} className="flex" {...(done && fresh ? pop() : {})}>
              <span className={done && fresh ? 'kg-draw' : 'block'}>
                <span className="block">
                  <Icon name="check" />
                </span>
              </span>
            </motion.span>
            {done && fresh && (
              <span className="kg-burst" aria-hidden>
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <i key={a} style={{ '--a': `${a}deg` } as React.CSSProperties} />
                ))}
              </span>
            )}
          </button>
        </div>
        {onRemove && showing && (
          <button
            ref={removeButton}
            type="button"
            aria-label={`Remove ${name}`}
            onClick={remove}
            // Rides just past the row's right edge. Only there while it shows: otherwise it would widen the page.
            className="absolute inset-y-0 left-full w-full rounded-r-btn bg-rush text-left text-ink"
          >
            <span className="block text-center font-black" style={{ width: REMOVE }}>Remove</span>
          </button>
        )}
      </motion.div>
    </motion.div>
  );
}
