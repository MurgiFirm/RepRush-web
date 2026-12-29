'use client';
/**
 * The movements the game parts share (docs/v3/MOTION.md): `fill` and `count`,
 * a pop on change, and "first visit animates, coming back does not".
 *
 * Why its own file: kit/base has the springs; these need state, and only this
 * folder uses them. Not exported from the kit.
 *
 * Load-bearing: only transform, opacity and text are written, and with less
 * motion every value lands on its end state at once.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion } from 'framer-motion';
import { lessMotion, pop } from '../base/motion';
import { countParts } from './format';

const seen = new Map<string, number>();

/**
 * True the first time `key` is shown in this visit to the app. The half second
 * lets the several mounts of one paint (lists, React's double render) agree.
 * Always true on the server, so it matches the phone's first paint.
 */
export function firstSight(key: string): boolean {
  if (typeof window === 'undefined') return true;
  const at = seen.get(key);
  if (at === undefined) seen.set(key, Date.now());
  return at === undefined || Date.now() - at < 500;
}

/**
 * Drives `draw` from 0 to `to` the first time (`fill`: 600 ms after `delay`
 * seconds), and on a spring from where it is when `to` changes. `draw` writes
 * straight to the DOM, so nothing re-renders per frame.
 */
export function useTween(key: string, to: number[], draw: (now: number[]) => void, delay = 0.12) {
  const at = useRef<number[] | null>(null);
  const paint = useRef(draw);
  paint.current = draw;
  const target = to.join();

  useLayoutEffect(() => {
    const first = at.current === null;
    const from = at.current ?? (firstSight(key) ? to.map(() => 0) : to);
    const set = (p: number) => {
      at.current = to.map((v, i) => (from[i] ?? 0) + (v - (from[i] ?? 0)) * p);
      paint.current(at.current);
    };
    if (lessMotion() || from.join() === target) return set(1);
    set(0);
    const run = animate(0, 1, {
      ...(first ? { duration: 0.6, ease: 'easeOut' as const, delay } : { type: 'spring' as const, stiffness: 300, damping: 30 }),
      onUpdate: set,
    });
    return () => run.stop();
    // `to` is read through `target`: a new array with the same numbers is no change.
  }, [target]);

  // A re-render can change what is drawn without changing the numbers (a new width).
  useLayoutEffect(() => {
    if (at.current) paint.current(at.current);
  });
}

/** Pops when `k` changes after the first paint, never on arrival. `on` false holds it still. */
export function PopOn({ k, on = true, className = 'inline-block', children }: {
  k: string | number;
  on?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (
    <motion.span key={k} className={className} {...(mounted.current && on ? pop() : {})}>
      {children}
    </motion.span>
  );
}

/**
 * A number that counts up (`count`), in whatever words surround it. Set it in a
 * `t-d*` class: Dela has tabular figures, Zen does not.
 * The final text holds the box and is what screen readers get.
 */
export function Count({ text }: { text: string }) {
  const parts = countParts(text);
  const ref = useRef<HTMLSpanElement>(null);
  useTween(
    `count:${text}`,
    [parts?.n ?? 0],
    ([v]) => {
      if (!ref.current || !parts) return;
      const digits = { minimumFractionDigits: parts.places, maximumFractionDigits: parts.places };
      ref.current.textContent = v === parts.n ? text : `${parts.pre}${v.toLocaleString('en-US', digits)}${parts.post}`;
    },
    0,
  );
  if (!parts) return <>{text}</>;
  return (
    <PopOn k={text} className="relative inline-block whitespace-nowrap tabular-nums">
      <span className="invisible" aria-hidden>{text}</span>
      <span ref={ref} className="absolute inset-0" aria-hidden />
      <span className="sr-only">{text}</span>
    </PopOn>
  );
}

/** A bar that fills with a transform. `value` is 0 to 100 and already clamped; the holder names it. */
export function Track({ id, value, color, height }: { id: string; value: number; color: string; height: number | string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useTween(`bar:${id}`, [value], ([v]) => {
    if (ref.current) ref.current.style.transform = `translateX(${Math.min(100, Math.max(0, v)) - 100}%)`;
  });
  return (
    <span className="relative isolate block w-full overflow-hidden rounded-full bg-raise" style={{ height }}>
      {/* The fill slides in from the left, so its round end keeps its shape. */}
      <span ref={ref} className="block h-full w-full rounded-full" style={{ backgroundColor: color, transform: 'translateX(-100%)' }} />
    </span>
  );
}

/** The element's width in px, for charts that must be drawn at their real size. */
export function useWidth(fallback = 314) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth || fallback);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [fallback]);
  return [ref, width] as const;
}
