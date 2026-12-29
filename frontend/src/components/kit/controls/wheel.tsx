'use client';
/**
 * The upright wheel of whole numbers, as the design's Age screen draws it: the
 * chosen one large in a red-edged box, two fading on each side.
 *
 * Why the rows are moved by hand: the scroller keeps even rows, so snapping is
 * the browser's, and only the figures are pushed apart, grown and faded to make
 * room for the box. Transform and opacity only.
 * Load-bearing: same rule as `Ruler` — no `onChange` from an outside change.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { clampNum } from './number';
import { nudge } from './press';
import { NumberField, spinKeys } from './spin';
import { useSnapPick } from './use-snap-pick';

// The design's measures, at 16 px text.
const PITCH = 35;
const HEIGHT = 245;
const BOX = 96;

export function Wheel({
  label, value, onChange, min, max,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
}) {
  const [editing, setEditing] = useState(false);
  // Follows the text size: the box is set in rem.
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const back = useRef(false);
  const count = Math.max(1, Math.floor(max - min) + 1);
  const index = Math.max(0, Math.min(count - 1, Math.round(value - min)));
  const pitch = PITCH * scale;

  const paint = (at: number) => {
    const rows = root.current?.querySelectorAll<HTMLElement>('[data-row]');
    rows?.forEach((row) => {
      const d = Number(row.dataset.row) - at;
      const far = Math.abs(d);
      const near = Math.min(1, far);
      const text = row.firstElementChild as HTMLElement;
      text.style.visibility = far > 2.5 ? 'hidden' : 'visible';
      if (far > 2.5) {
        text.style.transform = '';
        return;
      }
      text.style.transform = `translateY(${Math.sign(d) * near * pitch}px) scale(${1 - 0.625 * near})`;
      text.style.opacity = String(far <= 1 ? 1 - 0.2 * near : Math.max(0, 0.8 - 0.35 * (far - 1)));
      text.style.color = far < 0.5 ? 'rgb(var(--k-fg))' : 'rgb(var(--k-mute))';
    });
  };

  const { at, scroller, pick } = useSnapPick({
    axis: 'y',
    count,
    pitch,
    index,
    value,
    paint,
    onLand: (i) => {
      nudge('tick');
      onChange(min + i);
    },
  });
  const shown = at === null ? value : min + at;

  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(() => setScale((box.current?.offsetHeight || BOX) / BOX));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!editing && back.current) {
      back.current = false;
      scroller.ref.current?.focus();
    }
  }, [editing, scroller.ref]);

  // 4 rem, or less where the widest figure would leave the box.
  const size = `min(4rem, calc(min(13.75rem, 100cqw) / ${String(max).length * 0.9}))`;

  const rows = useMemo(
    () => Array.from({ length: count }, (_, i) => (
      <div key={i} data-row={i} className="flex snap-center items-center justify-center" style={{ height: pitch }}>
        {/* Out of sight until the first paint places it. */}
        <span className="t-d0 invisible whitespace-nowrap tabular-nums" style={{ fontSize: size }}>{min + i}</span>
      </div>
    )),
    [count, min, pitch, size],
  );
  const pad = (HEIGHT * scale - pitch) / 2;

  return (
    <div ref={root} className="kc-measure relative w-full select-none" style={{ height: HEIGHT * scale }}>
      <div
        ref={box}
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-[min(13.75rem,100%)] -translate-x-1/2 -translate-y-1/2 rounded-card border-2 border-rush bg-surface"
      />
      <div
        {...scroller}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={shown}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={String(shown)}
        onKeyDown={(e) => spinKeys(e, { value, min, max, step: 1 }, onChange, () => setEditing(true))}
        // The middle row is for typing; any other row comes to the middle.
        onClick={(e) => {
          const y = e.clientY - e.currentTarget.getBoundingClientRect().top - (HEIGHT * scale) / 2;
          if (Math.abs(y) <= (BOX * scale) / 2) setEditing(true);
          else pick(Math.max(0, Math.min(count - 1, index + Math.sign(y) * (Math.abs(y) > 88 * scale ? 2 : 1))));
        }}
        className={cn(
          'kc-scroll absolute inset-0 cursor-pointer snap-y snap-mandatory overflow-y-auto rounded-card',
          editing && 'invisible',
        )}
      >
        <div style={{ height: pad }} />
        {rows}
        <div style={{ height: pad }} />
      </div>
      {editing && (
        <div className="absolute left-1/2 top-1/2 w-[min(13.75rem,100%)] -translate-x-1/2 -translate-y-1/2">
          <NumberField
            label={label}
            value={value}
            min={min}
            max={max}
            className="t-d1 h-24"
            done={(n, byKey) => {
              back.current = byKey;
              setEditing(false);
              const whole = n === null ? value : clampNum(Math.round(n), min, max);
              if (whole !== value) onChange(whole);
            }}
          />
        </div>
      )}
    </div>
  );
}
