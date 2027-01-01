'use client';
/**
 * A short numeric code: one real input lying over `length` drawn boxes.
 *
 * Why one input: the phone's one-time-code autofill and pasting only work into
 * one. Load-bearing: no `maxLength`, which would cut "123 456" before the space
 * is taken out; `onDone` fires once per full code.
 */
import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import { lessMotion } from '../base/motion';
import { asciiDigits } from './number';

export function CodeField({
  label, length, value, onChange, onDone, error,
}: {
  label: string;
  length: number;
  value: string;
  onChange: (s: string) => void;
  onDone?: (s: string) => void;
  error?: string;
}) {
  const id = useId();
  const boxes = useRef<HTMLDivElement>(null);
  const done = useRef<string | null>(null);

  useEffect(() => {
    if (value.length < length) done.current = null;
  }, [value, length]);

  useEffect(() => {
    if (!error || lessMotion()) return;
    boxes.current?.animate(
      [0, -8, 8, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 320 },
    );
  }, [error]);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="t-s font-black [overflow-wrap:anywhere]">{label}</label>
      <div ref={boxes} className="kc-code relative flex gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              'kc-box t-d2 flex min-h-14 min-w-0 flex-1 items-center justify-center rounded-btn border-2 bg-surface tabular-nums',
              error ? 'border-rush' : 'border-line',
              // Where the next figure goes; lit only while the field has focus.
              i === Math.min(value.length, length - 1) && 'kc-next',
            )}
          >
            {value[i] && <span key={value[i]} className="kc-in">{value[i]}</span>}
          </span>
        ))}
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={(e) => {
            const code = asciiDigits(e.target.value).replace(/\D/g, '').slice(0, length);
            if (code !== value) onChange(code);
            if (code.length < length) done.current = null;
            else if (done.current !== code) {
              done.current = code;
              onDone?.(code);
            }
          }}
          // The caret is unseen, so keep it at the end; a select-all stays.
          onSelect={(e) => {
            const el = e.currentTarget;
            if (el.selectionStart === el.selectionEnd) el.setSelectionRange(el.value.length, el.value.length);
          }}
          className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
        />
      </div>
      <p id={`${id}-note`} className="t-s -mt-1 min-h-[1.4em] text-rush-text">
        {error && <span role="alert" className="kc-in block">{error}</span>}
      </p>
    </div>
  );
}
