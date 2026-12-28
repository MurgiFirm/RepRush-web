'use client';
/**
 * The number all three number controls share: a spinbutton that turns into a
 * field when tapped.
 *
 * Load-bearing: typed text goes through `parseNum` and is clamped, and nonsense
 * changes nothing, so the old number comes back (cases 39, 101).
 */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { clampNum, parseNum, round4, stepTo } from './number';
import { tick } from './snap';

export type Range = { value: number; min: number; max: number; step: number };

/** Arrows step, Page keys take ten steps, Home and End jump, Enter types. */
export function spinKeys(e: KeyboardEvent, range: Range, change: (n: number) => void, edit: () => void): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const { value, min, max, step } = range;
  const walk = (dir: 1 | -1, times: number) => {
    let n = value;
    for (let i = 0; i < times; i++) n = stepTo(n, dir, step, min, max);
    return n;
  };
  const next: Record<string, () => number> = {
    ArrowUp: () => walk(1, 1), ArrowRight: () => walk(1, 1),
    ArrowDown: () => walk(-1, 1), ArrowLeft: () => walk(-1, 1),
    PageUp: () => walk(1, 10), PageDown: () => walk(-1, 10),
    Home: () => min, End: () => max,
  };
  if (next[e.key]) {
    e.preventDefault();
    const n = next[e.key]();
    if (n !== value) change(n);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    edit();
  }
}

/**
 * The typed field, all selected. `done` gets the clamped number, or null for
 * nonsense or Escape; `byKey` says the focus should go back to the spinbutton.
 */
export function NumberField({
  label, value, min, max, className, done,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  className?: string;
  done: (n: number | null, byKey: boolean) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const over = useRef(false);
  const start = String(round4(value));

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  const finish = (keep: boolean, byKey: boolean) => {
    if (over.current) return;
    over.current = true;
    const raw = field.current?.value ?? '';
    // Untouched text is not a new number: the value may hold more places than shown.
    const n = keep && raw !== start ? parseNum(raw) : null;
    done(n === null ? null : clampNum(n, min, max), byKey);
  };

  return (
    <input
      ref={field}
      type="text"
      inputMode="decimal"
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      defaultValue={start}
      onBlur={() => finish(true, false)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        // Or a sheet around it closes too.
        e.stopPropagation();
        finish(e.key === 'Enter', true);
      }}
      className={cn('w-full min-w-0 rounded-small border-2 border-rush bg-surface text-center tabular-nums outline-none', className)}
    />
  );
}

/** Text that rolls a little, the way it went, each time it changes. */
export function Ticker({ text, value }: { text: string; value: number }) {
  const last = useRef(value);
  const way = useRef(0);
  if (value !== last.current) {
    way.current = value > last.current ? 1 : -1;
    last.current = value;
  }
  return (
    <motion.span
      key={text}
      // No roll on arrival: `way` is 0 until the first change.
      initial={way.current ? { y: way.current * 8, opacity: 0.35 } : false}
      animate={{ y: 0, opacity: 1 }}
      transition={tick()}
      className="inline-block whitespace-nowrap"
    >
      {text}
    </motion.span>
  );
}

/**
 * The big number with its unit. It shrinks to its box before it would overflow,
 * at any text size: `size` is its full size.
 */
export function SpinNumber({
  label, value, min, max, step, format, unit, onChange, size, unitClass,
}: Range & {
  label: string;
  format?: (n: number) => string;
  unit?: string;
  onChange: (n: number) => void;
  size: string;
  /** The unit's own type and its space from the number. */
  unitClass: string;
}) {
  const [editing, setEditing] = useState(false);
  const spin = useRef<HTMLDivElement>(null);
  const back = useRef(false);
  const text = format ? format(value) : String(round4(value));

  useEffect(() => {
    if (!editing && back.current) {
      back.current = false;
      spin.current?.focus();
    }
  }, [editing]);

  // The number's rough width in ems, for `.kc-fit`: Dela's figures are wide.
  const fit = { '--kc-size': size, '--kc-ems': Math.max(1, text.length * 0.86) } as CSSProperties;

  return (
    <div className="kc-measure w-full">
      {editing ? (
        <NumberField
          label={label}
          value={value}
          min={min}
          max={max}
          className="t-d1"
          done={(n, byKey) => {
            back.current = byKey;
            setEditing(false);
            if (n !== null && n !== value) onChange(n);
          }}
        />
      ) : (
        <div
          ref={spin}
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={unit ? `${text} ${unit}` : text}
          onClick={() => setEditing(true)}
          onKeyDown={(e) => spinKeys(e, { value, min, max, step }, onChange, () => setEditing(true))}
          className="flex min-h-11 cursor-text select-none flex-wrap items-end justify-center rounded-small"
        >
          <span style={fit} className="kc-fit font-[family-name:var(--font-dela)] leading-none tabular-nums">
            <Ticker text={text} value={value} />
          </span>
          {unit && <span className={cn('text-mute', unitClass)}>{unit}</span>}
        </div>
      )}
    </div>
  );
}
