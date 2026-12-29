'use client';
/**
 * The one thing every tappable part does: act once, and say why when it cannot.
 *
 * Why here: a double tap that saves twice (case 92) is a bug on every screen
 * unless the control itself refuses it.
 * Load-bearing: the lock is a ref, because state is one render late and the
 * second tap of a double tap arrives before it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Press } from '../types';
import { feel } from '../base/feel';
import { useGo } from '../shell/nav';
import { toast } from '../shell/toast';

const GAP_MS = 400;
const SPIN_AFTER_MS = 300;

/**
 * `feel` for a drag or a hold: before the first real tap Chrome blocks the buzz
 * and logs an error, and neither of those counts as one.
 */
export function nudge(kind: Parameters<typeof feel>[0]): void {
  if (navigator.userActivation?.hasBeenActive !== false) feel(kind);
}

const isThenable = (x: unknown): x is PromiseLike<unknown> =>
  !!x && typeof (x as PromiseLike<unknown>).then === 'function';

/**
 * `run` acts and returns true, or returns false: locked, or off. It locks while a
 * promise from `onPress` is out, and for 400 ms after each run either way. A
 * rejected promise unlocks quietly: the screen shows its own error.
 */
export function usePress({ onPress, href, disabled, why }: Press & { disabled?: boolean; why?: string }) {
  const go = useGo();
  const out = useRef(false);
  const last = useRef(-Infinity);
  const timer = useRef(0);
  const [busy, setBusy] = useState(false);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const run = useCallback((): boolean => {
    if (disabled) {
      if (why) {
        feel('no');
        toast(why);
      }
      return false;
    }
    if (out.current || performance.now() - last.current < GAP_MS) return false;
    last.current = performance.now();

    const result = onPress?.();
    if (href) go(href);
    if (isThenable(result)) {
      out.current = true;
      setBusy(true);
      timer.current = window.setTimeout(() => setSpinning(true), SPIN_AFTER_MS);
      const done = () => {
        window.clearTimeout(timer.current);
        out.current = false;
        setBusy(false);
        setSpinning(false);
      };
      result.then(done, done);
    }
    return true;
  }, [onPress, href, disabled, why, go]);

  return { run, busy, spinning };
}
