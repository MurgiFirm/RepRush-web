'use client';
/**
 * A native scroller that lands on one row, for `Ruler` and `Wheel`: the browser
 * does momentum and snapping, this turns scroll offset into a row and back.
 *
 * Load-bearing (case 39): `onLand` fires only when the person moved the scroller.
 * Moving it because the outside changed the value is silent, or switching units
 * back and forth would round the value a little further each time.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SETTLE_MS = 120;
const useLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function useSnapPick({
  axis, count, pitch, index, value, onLand, paint,
}: {
  axis: 'x' | 'y';
  count: number;
  /** Pixels from one row to the next. */
  pitch: number;
  /** The row nearest the value. */
  index: number;
  value: number;
  onLand: (row: number) => void;
  /** Called with the scroll offset, in rows, whenever it moves. */
  paint?: (at: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const byHand = useRef(false);
  const held = useRef(false);
  const timer = useRef(0);
  const [at, setAt] = useState<number | null>(null);
  const [settled, setSettled] = useState(0);
  const live = useRef({ count, pitch, index, onLand, paint });
  live.current = { count, pitch, index, onLand, paint };

  const offset = useCallback(
    () => (ref.current ? (axis === 'x' ? ref.current.scrollLeft : ref.current.scrollTop) : 0),
    [axis],
  );
  const rowAt = useCallback(
    () => Math.max(0, Math.min(live.current.count - 1, Math.round(offset() / live.current.pitch))),
    [offset],
  );

  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const to = live.current.index * live.current.pitch;
    el.scrollTo({ [axis === 'x' ? 'left' : 'top']: to, behavior: 'instant' as ScrollBehavior });
    live.current.paint?.(offset() / live.current.pitch);
  }, [axis, offset]);

  // The outside spoke: follow it, and count nothing that follows as the person's.
  useLayout(() => {
    if (held.current) return;
    byHand.current = false;
    window.clearTimeout(timer.current);
    setAt(null);
    sync();
  }, [index, value, count, pitch, settled, sync]);

  // A scroller inside a closed sheet has no size to scroll in: follow once it has.
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(() => { if (!byHand.current) sync(); });
    watch.observe(ref.current);
    return () => {
      watch.disconnect();
      window.clearTimeout(timer.current);
    };
  }, [sync]);

  const land = useCallback(() => {
    if (held.current || !byHand.current) return;
    byHand.current = false;
    const row = rowAt();
    setAt(null);
    setSettled((n) => n + 1);
    if (row !== live.current.index) live.current.onLand(row);
  }, [rowAt]);

  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(land, SETTLE_MS);
  }, [land]);

  const take = () => { byHand.current = true; };
  const let_go = () => {
    held.current = false;
    arm();
  };

  return {
    /** The row under the person's finger, or null when they are not scrolling. */
    at,
    /** Move there as the person would, so it counts. */
    pick: (row: number) => {
      take();
      ref.current?.scrollTo({ [axis === 'x' ? 'left' : 'top']: row * pitch, behavior: 'smooth' });
    },
    scroller: {
      ref,
      onScroll: () => {
        live.current.paint?.(offset() / live.current.pitch);
        if (!byHand.current) return;
        setAt(rowAt());
        arm();
      },
      onTouchStart: () => { held.current = true; take(); },
      onTouchEnd: let_go,
      onTouchCancel: let_go,
      onPointerDown: take,
      onWheel: take,
    },
  };
}
