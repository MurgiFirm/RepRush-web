'use client';
/**
 * Where questions and toasts are drawn, once, above every page. It also starts
 * the history rules and the keyboard watch, because KitBoot mounts it everywhere.
 *
 * Load-bearing: the two live regions are always in the page. A screen reader
 * misses a region that arrives with its message, and Radix hides everything
 * without `aria-live` while a sheet is open.
 */
import { forwardRef, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { lessMotion } from '../base/motion';
import { Button } from '../controls';
import { answer, currentQuestion, onQuestion, type Answer, type Question as Q } from './ask';
import { install } from './history';
import { watchKeyboard } from './hooks';
import { Question } from './sheet';
import { currentToast, dismissToast, onToast, type ToastMessage } from './toast';

export { ask, type AskOptions, type Answer } from './ask';

const nothing = () => null;

/** The first waiting question. The last one stays drawn while it slides away. */
function Questions() {
  const now = useSyncExternalStore(onQuestion, currentQuestion, nothing);
  const last = useRef<Q | null>(null);
  if (now) last.current = now;
  const q = last.current;
  if (!q) return null;
  const say = (a: Answer) => () => answer(q.id, a);

  return (
    <Question key={q.id} open={!!now} request={say('no')} pose={q.pose} title={q.title} body={q.body}>
      {/* `yes` on top. With `danger` it goes quiet and `no` is the red one. */}
      <Button kind={q.danger ? 'line' : 'rush'} onPress={say('yes')}>{q.yes}</Button>
      {q.third && <Button kind="line" onPress={say('third')}>{q.third}</Button>}
      <Button kind={q.danger ? 'rush' : q.third ? 'quiet' : 'line'} onPress={say('no')}>{q.no}</Button>
    </Question>
  );
}

// `popLayout` measures the leaving card, so it needs the ref.
const ToastCard = forwardRef<HTMLDivElement, { message: ToastMessage }>(function ToastCard({ message }, ref) {
  const held = useRef({ hover: false, focus: false, touch: false });
  const undone = useRef(false);
  const close = () => dismissToast(message.id);

  useEffect(() => {
    let left = message.undo ? 5000 : 4000;
    const tick = window.setInterval(() => {
      const h = held.current;
      if (h.hover || h.focus || h.touch || document.hidden) return;
      if ((left -= 100) <= 0) dismissToast(message.id);
    }, 100);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && dismissToast(message.id);
    window.addEventListener('keydown', esc, true);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('keydown', esc, true);
    };
  }, [message]);

  const hold = (key: 'hover' | 'focus' | 'touch', on: boolean) => () => {
    held.current[key] = on;
  };
  const off = lessMotion();

  return (
    <motion.div
      ref={ref}
      initial={{ y: 16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 16, opacity: 0, pointerEvents: 'none' }}
      transition={off ? { duration: 0 } : { duration: 0.2 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 1 }}
      onDragEnd={(_, info) => (info.offset.y > 24 || info.velocity.y > 300) && close()}
      onPointerEnter={(e) => e.pointerType === 'mouse' && hold('hover', true)()}
      onPointerLeave={hold('hover', false)}
      onPointerDown={hold('touch', true)}
      onPointerUp={hold('touch', false)}
      onPointerCancel={hold('touch', false)}
      onFocus={hold('focus', true)}
      onBlur={hold('focus', false)}
      className={cn(
        'pointer-events-auto flex min-h-12 w-full touch-none items-center gap-3 rounded-card px-4 py-2 font-bold',
        message.bad ? 'border-2 border-rush bg-surface text-fg' : 'bg-bubble text-bubble-text',
      )}
    >
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{message.text}</span>
      {message.undo && (
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-small px-3 font-black underline underline-offset-4"
          onClick={() => {
            if (undone.current) return;
            undone.current = true;
            message.undo?.();
            close();
          }}
        >
          Undo
        </button>
      )}
    </motion.div>
  );
});

function Toasts() {
  const message = useSyncExternalStore(onToast, currentToast, nothing);
  const region = (bad: boolean) => (
    <div role={bad ? 'alert' : 'status'} aria-live={bad ? 'assertive' : 'polite'} className="w-full max-w-[440px]">
      <AnimatePresence mode="popLayout" initial={false}>
        {message && !!message.bad === bad && <ToastCard key={message.id} message={message} />}
      </AnimatePresence>
    </div>
  );
  return (
    <div data-ks-toast className="kit ks-toasts pointer-events-none fixed right-0 z-[70] flex flex-col items-center px-5">
      {region(false)}
      {region(true)}
    </div>
  );
}

export function Overlays() {
  const router = useRouter();
  // Waits for the page: the server has no portal to draw into.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    install(router);
    setReady(true);
    return watchKeyboard();
  }, [router]);
  return ready ? (
    <>
      <Toasts />
      <Questions />
    </>
  ) : null;
}
