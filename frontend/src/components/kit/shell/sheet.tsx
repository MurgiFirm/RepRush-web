'use client';
/**
 * What opens over the page: `Sheet` and `Dialog`, on Radix Dialog for the focus
 * trap, scroll lock, Esc and names.
 *
 * Why one `Layer` under both: a question is a sheet that cannot be dragged and
 * has Rep on top (the design's `sheet` and `ask`).
 *
 * Load-bearing: Radix never closes anything itself here. Every way of closing is
 * a request; with unsaved typing it asks first and the sheet stays put.
 */
import { forwardRef, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, type MotionValue, PresenceContext } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { Pose } from '../types';
import { fade, lessMotion, rise } from '../base/motion';
import { Rep } from '../base/rep';
import { IconButton } from '../controls';
import { ask } from './ask';
import { LEAVE, install, openLayer, scopedDirty, watchUnload, type Layer as Entry } from './history';
import { useMedia } from './hooks';
import { SheetScope } from './nav';

/** Puts an open layer on the history's stack, so Back closes it. */
function useLayer(open: boolean, layer: Entry) {
  const latest = useRef(layer);
  latest.current = layer;
  useEffect(() => {
    if (!open) return;
    install();
    return openLayer({
      close: (force) => latest.current.close(force),
      dirty: () => latest.current.dirty(),
    });
  }, [open]);
}

/** Back to what opened it, or to the page's heading when that has gone. */
function returnFocus(opener: Element | null) {
  if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) {
    opener.focus({ preventScroll: true });
    return;
  }
  const heading = document.querySelector<HTMLElement>('main h1, h1');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

type LayerProps = {
  open: boolean;
  request: () => void;
  art?: ReactNode;
  tall?: boolean;
  panel: RefObject<HTMLDivElement>;
  y?: MotionValue<number>;
  children: ReactNode;
};

/*
 * A tap outside is the backdrop's click, not Radix's pointerdown: a question
 * opened on the way down loses the focus to the page on the way up.
 */
function Layer({ open, request, ...surface }: LayerProps) {
  const opener = useRef<Element | null>(null);
  const was = useRef(false);
  // Read while rendering: Radix moves the focus before any effect of ours runs.
  if (open && !was.current && typeof document !== 'undefined') opener.current = document.activeElement;
  was.current = open;

  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && request()}>
      <AnimatePresence>
        {open && (
          <Radix.Portal forceMount>
            <Surface {...surface} onOutside={request} onReturn={() => returnFocus(opener.current)} />
          </Radix.Portal>
        )}
      </AnimatePresence>
    </Radix.Root>
  );
}

type SurfaceProps = Omit<LayerProps, 'open' | 'request'> & { onOutside: () => void; onReturn: () => void };

// The portal hands its child a ref.
const Surface = forwardRef<HTMLDivElement, SurfaceProps>(function Surface({ art, tall, panel, y, children, onOutside, onReturn }, ref) {
  const present = useIsPresent();
  const wide = useMedia('(min-width: 900px)');
  // On a wide screen the panel is in the middle, so it has no edge to slide from.
  const arrive = wide
    ? { ...rise(), initial: { y: 24, opacity: 0 }, animate: { y: 0, opacity: 1 }, exit: { y: 24, opacity: 0 } }
    : rise();
  return (
    <div ref={ref} className={cn('kit ks-layer', !present && 'ks-closing', art && 'ks-with-art', tall && 'ks-tall')}>
      <Radix.Overlay asChild>
        <motion.div
          {...fade()}
          className="ks-backdrop fixed inset-0 z-[60]"
          // Keeps the focus where it was, so it can return there.
          onMouseDown={(e) => e.preventDefault()}
          onClick={onOutside}
        />
      </Radix.Overlay>
      {art && (
        <motion.div {...fade()} className="ks-art pointer-events-none fixed inset-x-0 top-0 z-[61] flex justify-center">
          {art}
        </motion.div>
      )}
      <div className="ks-holder pointer-events-none fixed inset-0 z-[61] flex items-end justify-center">
        <motion.div {...arrive} className="flex w-full max-w-[480px] justify-center">
          <Radix.Content
            asChild
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              onReturn();
            }}
            // Only the backdrop closes: a tap on the toast is not a tap outside.
            onInteractOutside={(e) => e.preventDefault()}
          >
            <motion.div ref={panel} style={{ y }} className="ks-sheet pointer-events-auto flex w-full flex-col bg-surface text-fg">
              {/*
               * What is inside does not take part in the sheet's leaving. A sliding
               * pill (`layoutId`) that had moved never reported it was done, so the
               * closed sheet stayed, invisible, with the page behind it dead.
               */}
              <PresenceContext.Provider value={null}>{children}</PresenceContext.Provider>
            </motion.div>
          </Radix.Content>
        </motion.div>
      </div>
    </div>
  );
});

/**
 * Follows a finger down: from the handle always, from the content only when it
 * is scrolled to the top. Lets go past 30% or on a fast flick.
 */
function useDrag(panel: RefObject<HTMLDivElement>, y: MotionValue<number>, on: boolean, open: boolean, release: () => void) {
  const openRef = useRef(open);
  openRef.current = open;
  const last = useRef(release);
  last.current = release;
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  // The portal mounts after this component's effects, so look on the next frame.
  useEffect(() => {
    if (!open) return;
    y.set(0);
    const frame = requestAnimationFrame(() => setNode(panel.current));
    return () => {
      cancelAnimationFrame(frame);
      setNode(null);
    };
  }, [open, panel, y]);

  useEffect(() => {
    if (!node || !on) return;
    let start: { x: number; y: number } | null = null;
    let dragging = false;
    let trail: { y: number; t: number }[] = [];
    const spring = () => animate(y, 0, lessMotion() ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 });

    const move = (dy: number) => {
      y.set(Math.max(0, dy));
      trail = [...trail.slice(-3), { y: dy, t: performance.now() }];
    };
    const end = () => {
      if (dragging) {
        const [a, b] = [trail[0], trail[trail.length - 1]];
        const speed = a && b && b.t > a.t && performance.now() - b.t < 80 ? (b.y - a.y) / (b.t - a.t) : 0;
        if (y.get() > node.offsetHeight * 0.3 || (speed > 0.6 && y.get() > 24)) {
          last.current();
          // Still open a moment later means it asked first, or refused.
          window.setTimeout(() => openRef.current && spring(), 30);
        } else spring();
      }
      start = null;
      dragging = false;
      trail = [];
    };

    /** A scroller, wheel or slider under the finger keeps the gesture. */
    const taken = (target: Element) => {
      if (target.closest('input[type="range"], [data-nodrag]')) return true;
      for (let el: Element | null = target; el && el !== node; el = el.parentElement) {
        const scrolls = el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);
        if (scrolls && (!el.hasAttribute('data-sheet-body') || el.scrollTop > 0)) return true;
      }
      return false;
    };
    const handle = (target: EventTarget | null) => {
      const el = target as Element;
      return !!el.closest('[data-grab]') && !el.closest('button, a, input');
    };

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !handle(e.target)) return;
      start = { x: e.clientX, y: e.clientY };
      dragging = true;
      node.setPointerCapture(e.pointerId);
    };
    const drag = (e: PointerEvent) => {
      if (dragging && start && node.hasPointerCapture(e.pointerId)) move(e.clientY - start.y);
    };
    const up = (e: PointerEvent) => {
      if (node.hasPointerCapture(e.pointerId)) end();
    };
    const touchStart = (e: TouchEvent) => {
      const target = e.target as Element;
      if (e.touches.length !== 1 || handle(target) || taken(target)) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const touchMove = (e: TouchEvent) => {
      if (!start || handle(e.target)) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!dragging) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        // Upward or sideways is a scroll, not a drag.
        if (dy <= Math.abs(dx)) {
          start = null;
          return;
        }
        dragging = true;
      }
      e.preventDefault();
      move(dy);
    };
    const touchEnd = (e: TouchEvent) => {
      if (!handle(e.target)) end();
    };

    node.addEventListener('pointerdown', down);
    node.addEventListener('pointermove', drag);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('touchstart', touchStart, { passive: true });
    node.addEventListener('touchmove', touchMove, { passive: false });
    node.addEventListener('touchend', touchEnd);
    node.addEventListener('touchcancel', touchEnd);
    return () => {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', drag);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
      node.removeEventListener('touchstart', touchStart);
      node.removeEventListener('touchmove', touchMove);
      node.removeEventListener('touchend', touchEnd);
      node.removeEventListener('touchcancel', touchEnd);
    };
  }, [node, on, y]);
}

/** The height of the top sheet's foot, so a toast can sit above it. */
const feet: { h: number }[] = [];
const writeFoot = () =>
  document.documentElement.style.setProperty('--ks-sheet-foot', `${feet[feet.length - 1]?.h ?? 0}px`);

function SheetFoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const own = { h: 0 };
    feet.push(own);
    const seen = new ResizeObserver(() => {
      own.h = ref.current?.offsetHeight ?? 0;
      writeFoot();
    });
    seen.observe(ref.current!, { box: 'border-box' });
    return () => {
      seen.disconnect();
      feet.splice(feet.indexOf(own), 1);
      writeFoot();
    };
  }, []);
  return (
    <div ref={ref} className="ks-pad flex shrink-0 flex-col gap-3 px-5 pt-4">
      {children}
    </div>
  );
}

/**
 * A panel from the bottom (in the middle from 900 px). Closes by drag, Back,
 * Esc, a tap outside and its close button; with `dirty`, or unsaved typing
 * inside it, each of those asks first. `art` sits above the sheet on the dimmed page.
 */
export function Sheet({
  open, onClose, title, children, foot, art, dirty, tall,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  foot?: ReactNode;
  art?: ReactNode;
  dirty?: boolean;
  /** Full height from the start, for a list that changes length as it is searched. */
  tall?: boolean;
}) {
  const scope = useRef({}).current;
  const asking = useRef(false);
  const latest = useRef({ onClose, dirty });
  latest.current = { onClose, dirty };
  const isDirty = useCallback(() => !!latest.current.dirty || scopedDirty(scope), [scope]);

  const request = useCallback(
    async (force?: boolean) => {
      if (!force && isDirty()) {
        if (asking.current) return;
        asking.current = true;
        const answer = await ask(LEAVE);
        asking.current = false;
        if (answer !== 'yes') return;
      }
      latest.current.onClose();
    },
    [isDirty],
  );
  useLayer(open, { close: (force) => void request(force), dirty: isDirty });
  // The prop changes without the stack changing, so closing the tab must be re-armed here.
  useEffect(() => watchUnload(), [dirty]);

  const panel = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const wide = useMedia('(min-width: 900px)');
  useDrag(panel, y, !wide, open, () => void request());

  return (
    <Layer open={open} request={() => void request()} art={art} tall={tall} panel={panel} y={y}>
      <SheetScope.Provider value={scope}>
        <div data-grab className="relative flex shrink-0 touch-none select-none items-center justify-between gap-3 px-5 pb-4 pt-[26px]">
          <span aria-hidden className="ks-grab absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
          <Radix.Title className="t-d2 ks-fit min-w-0 [overflow-wrap:anywhere]">{title}</Radix.Title>
          <IconButton icon="close" label="Close" onPress={() => void request()} />
        </div>
        <div data-sheet-body className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5', !foot && 'ks-pad')}>
          <div className="flex flex-col gap-4">{children}</div>
        </div>
        {foot && <SheetFoot>{foot}</SheetFoot>}
      </SheetScope.Provider>
    </Layer>
  );
}

type FaceProps = {
  open: boolean;
  request: () => void;
  pose?: Pose;
  title: string;
  body?: ReactNode;
  children: ReactNode;
};

/** The dialog's look without a history entry: `ask` keeps its own. */
export function Question({ open, request, pose, title, body, children }: FaceProps) {
  const panel = useRef<HTMLDivElement>(null);
  const short = useMedia('(max-height: 640px)');
  return (
    <Layer open={open} request={request} panel={panel}>
      <div className="ks-pad flex min-h-0 flex-col items-center gap-4 overflow-y-auto px-5 pt-7 text-center">
        {pose && <Rep pose={pose} height={short ? 110 : 150} eager />}
        <Radix.Title className="t-d2 ks-fit max-w-full [overflow-wrap:anywhere]">{title}</Radix.Title>
        {body && <div className="max-w-full text-mute [overflow-wrap:anywhere]">{body}</div>}
        <div className="flex w-full shrink-0 flex-col gap-3 pt-2">{children}</div>
      </div>
    </Layer>
  );
}

/** A question with its own buttons as `children`. Back, Esc and a tap outside call `onClose`. */
export function Dialog({
  open, onClose, ...face
}: { open: boolean; onClose: () => void; pose?: Pose; title: string; body?: ReactNode; children: ReactNode }) {
  useLayer(open, { close: () => onClose(), dirty: () => false });
  return <Question open={open} request={onClose} {...face} />;
}
