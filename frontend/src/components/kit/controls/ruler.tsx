'use client';
/**
 * The sideways ruler for height and bodyweight.
 *
 * Load-bearing (case 39): `onChange` fires once per value the person lands on,
 * never because `value` changed from outside. A value between ticks stays on
 * show as it is until the person moves it. Only the ticks near the middle are
 * drawn; every value still has an empty snap point.
 * ponytail: typing takes the ruler's own number, so inches while it shows feet;
 * a feet-and-inches field is the upgrade.
 */
import { useMemo } from 'react';
import { ChipRow } from './chips';
import { round4 } from './number';
import { nudge } from './press';
import { SpinNumber } from './spin';
import { useSnapPick } from './use-snap-pick';

const PITCH = 12; // a 3 px tick and a 9 px gap
const REACH = 29; // 59 ticks drawn at most

export function Ruler({
  label, value, onChange, min, max, step, format, unit, units, onUnit,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step: number;
  format?: (n: number) => string;
  unit: string;
  units?: { value: string; label: string }[];
  onUnit?: (u: string) => void;
}) {
  const count = Math.max(1, Math.floor((max - min) / step + 1e-6) + 1);
  const index = Math.max(0, Math.min(count - 1, Math.round((value - min) / step)));
  const valueAt = (i: number) => round4(min + i * step);
  const { at, scroller } = useSnapPick({
    axis: 'x',
    count,
    pitch: PITCH,
    index,
    value,
    onLand: (i) => {
      nudge('tick');
      onChange(valueAt(i));
    },
  });
  const centre = at ?? index;

  const stops = useMemo(
    () => Array.from({ length: count }, (_, i) => (
      <span key={i} className="absolute top-0 h-full w-3 snap-center" style={{ left: i * PITCH }} />
    )),
    [count],
  );
  const ticks = [];
  for (let i = Math.max(0, centre - REACH); i <= Math.min(count - 1, centre + REACH); i++) {
    const fifth = valueAt(i) / (step * 5);
    ticks.push(
      <span
        key={i}
        className="absolute bottom-0 w-[3px] rounded-sm bg-mute"
        style={{ left: i * PITCH + 4.5, height: Math.abs(fifth - Math.round(fifth)) < 1e-4 ? 46 : 26 }}
      />,
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-4">
      {units && (
        <ChipRow
          label={`${label} unit`}
          items={units}
          value={units.find((u) => u.value === unit || u.label === unit)?.value ?? null}
          onChange={(u) => onUnit?.(u)}
          wrap
        />
      )}
      <SpinNumber
        label={label}
        value={at === null ? value : valueAt(at)}
        min={min}
        max={max}
        step={step}
        format={format}
        unit={unit}
        onChange={onChange}
        size="4rem"
        unitClass="t-d2 ml-2"
      />
      <div className="relative h-[84px] w-full">
        {/* Decorative: the number above is the control. */}
        <div {...scroller} tabIndex={-1} aria-hidden className="kc-scroll absolute inset-0 flex snap-x snap-mandatory overflow-x-auto">
          <span className="h-full w-[calc(50%-6px)] shrink-0" />
          <div className="relative h-full shrink-0" style={{ width: count * PITCH }}>
            {stops}
            {ticks}
          </div>
          <span className="h-full w-[calc(50%-6px)] shrink-0" />
        </div>
        <span aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-[80px] w-[3px] -translate-x-1/2 rounded-sm bg-rush" />
      </div>
    </div>
  );
}
