'use client';
/**
 * A number with minus and plus. Hold to speed up, tap the number to type.
 *
 * Load-bearing: unlike a button it steps on pointerdown, since holding is the
 * point; so the two buttons take no scroll gestures, and every way of letting go
 * (up, cancel, lost capture, blur, page hidden) stops the run.
 */
import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '../base/icon';
import { holdDelay, stepTo } from './number';
import { nudge } from './press';
import { SpinNumber } from './spin';

/** `step` acts once and says whether there is further to go. */
function useHold(step: () => boolean) {
  const timer = useRef(0);
  const act = useRef(step);
  act.current = step;

  const stop = useCallback(() => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const hidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('blur', stop);
    };
  }, [stop]);

  const start = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stop();
    let n = 1;
    const run = () => {
      if (!act.current()) return;
      timer.current = window.setTimeout(run, holdDelay(++n));
    };
    run();
  };

  return {
    onPointerDown: start,
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onBlur: stop,
    onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
  };
}

function Side({ icon, label, off, step }: { icon: 'minus' | 'plus'; label: string; off: boolean; step: () => boolean }) {
  const hold = useHold(step);
  return (
    <button
      type="button"
      // The number is the one Tab stop; arrows do what these do.
      tabIndex={-1}
      aria-label={label}
      aria-disabled={off || undefined}
      {...hold}
      // A click with no pointer behind it: a screen reader.
      onClick={(e) => { if (e.detail === 0) step(); }}
      className={cn(
        'k-press kc-btn flex h-11 w-11 shrink-0 touch-none select-none items-center justify-center rounded-icon bg-raise',
        off ? 'text-mute opacity-50' : 'text-fg',
      )}
    >
      <Icon name={icon} />
    </button>
  );
}

export function Stepper({
  label, value, onChange, min, max, step, unit, format,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step: number;
  unit?: string;
  format?: (n: number) => string;
}) {
  // Ahead of the prop while a run outpaces the renders.
  const now = useRef(value);
  now.current = value;

  const move = (dir: 1 | -1) => {
    const from = now.current;
    const next = stepTo(from, dir, step, min, max);
    if (dir > 0 ? next <= from : next >= from) {
      nudge('no');
      return false;
    }
    now.current = next;
    onChange(next);
    const end = next === (dir > 0 ? max : min);
    nudge(end ? 'no' : 'tick');
    return !end;
  };

  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-[1_1_7rem] flex-col items-center gap-2 rounded-card border-2 border-line bg-surface p-4">
      <span aria-hidden className="t-s max-w-full text-center font-bold text-mute [overflow-wrap:anywhere]">{label}</span>
      <SpinNumber
        label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        unit={unit}
        onChange={onChange}
        size="2.5rem"
        unitClass="t-body ml-1 font-bold"
      />
      <div className="flex flex-wrap justify-center gap-2">
        <Side icon="minus" label={`Less ${label}`} off={value <= min} step={() => move(-1)} />
        <Side icon="plus" label={`More ${label}`} off={value >= max} step={() => move(1)} />
      </div>
    </div>
  );
}
