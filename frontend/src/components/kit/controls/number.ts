/**
 * The arithmetic behind typed and stepped numbers (Stepper, Ruler, Wheel).
 *
 * Why it exists: a comma, a Bangla digit or a 0.1 step must not turn into a
 * different weight than the one the person meant (cases 39, 101).
 * Load-bearing: no imports; tools/checks/kit-controls.mjs runs this file alone.
 */

/** Bangla, Arabic and Persian digits and marks as their ASCII twins. */
export function asciiDigits(raw: string): string {
  return raw
    .replace(/[\u09E6-\u09EF]/g, (c) => String(c.charCodeAt(0) - 0x09e6))
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',');
}

/**
 * What a person typed, as a number, or `null` when it is not one.
 *
 * With both marks the last is the decimal one. A lone comma before exactly three
 * digits groups thousands ("1,250"), unless it follows a leading zero ("0,125").
 * A lone dot is always a decimal mark.
 */
export function parseNum(raw: string): number | null {
  let s = asciiDigits(String(raw).trim());
  const sign = s.startsWith('-') ? -1 : 1;
  if (sign < 0) s = s.slice(1);
  if (!/^[\d.,]*\d[\d.,]*$/.test(s)) return null;

  const dot = s.lastIndexOf('.');
  const comma = s.lastIndexOf(',');
  let decimal = '';
  if (dot >= 0 && comma >= 0) decimal = dot > comma ? '.' : ',';
  else if (dot >= 0) decimal = s.indexOf('.') === dot ? '.' : '';
  else if (comma >= 0) decimal = s.indexOf(',') === comma && !/^[1-9]\d{0,2},\d{3}$/.test(s) ? ',' : '';
  const group = decimal ? (decimal === '.' ? ',' : '.') : dot >= 0 ? '.' : ',';

  const at = decimal ? s.lastIndexOf(decimal) : s.length;
  const whole = s.slice(0, at);
  const rest = s.slice(at + 1);
  if (!/^\d*$/.test(rest)) return null;
  if (whole.includes(group) && !new RegExp(`^\\d{1,3}(\\${group}\\d{3})+$`).test(whole)) return null;
  if (!whole.includes(group) && !/^\d*$/.test(whole)) return null;
  const n = Number(`${whole.split(group).join('') || '0'}.${rest || '0'}`);
  return Number.isFinite(n) ? sign * n || 0 : null;
}

/** Four places, so 0.1 steps never show 0.30000000000000004. */
export const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

export const clampNum = (n: number, min: number, max: number) => round4(Math.min(max, Math.max(min, n)));

/**
 * The next multiple of `step`, counted from `min`, above (`dir` 1) or below
 * (-1) `value`. A value between steps goes to the nearest one that way.
 */
export function stepTo(value: number, dir: 1 | -1, step: number, min: number, max: number): number {
  const k = (value - min) / step;
  const n = dir > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1;
  return clampNum(min + n * step, min, max);
}

/** How long a held button waits before its step number `n` (the second is 2). */
export function holdDelay(n: number): number {
  if (n <= 2) return 400;
  if (n < 10) return 120;
  return n < 30 ? 60 : 30;
}

export function __selfcheck(): string {
  const parsed: [string, number | null][] = [
    ['82,5', 82.5], ['82.5', 82.5], [' 7 ', 7], ['1,250', 1250], ['1.250', 1.25], ['0,125', 0.125],
    ['1.234,5', 1234.5], ['1,234.5', 1234.5], ['1,234,567', 1234567], ['1250,000', 1250], ['.5', 0.5],
    ['5.', 5], ['-2,5', -2.5], ['৮২.৫', 82.5], ['٨٢٫٥', 82.5], ['۱۲', 12],
    ['', null], ['-', null], ['.', null], ['1e5', null], ['12kg', null], ['1 250', null], ['1.2,3', null],
    ['1..2', null], ['9'.repeat(400), null],
  ];
  for (const [raw, want] of parsed)
    if (parseNum(raw) !== want) throw new Error(`parseNum("${raw.slice(0, 20)}") is ${parseNum(raw)}, not ${want}`);

  const steps: [number, 1 | -1, number, number, number, number][] = [
    [20, 1, 2.5, 20, 100, 22.5], [82.4, 1, 2.5, 20, 100, 82.5], [82.4, -1, 2.5, 20, 100, 80],
    [100, 1, 2.5, 20, 100, 100], [20, -1, 2.5, 20, 100, 20], [0.2, 1, 0.1, 0, 1, 0.3],
    [99, 1, 3, 0, 100, 100], [100, -1, 3, 0, 100, 99], [5, 1, 2.5, 20, 100, 20],
  ];
  for (const [v, dir, step, min, max, want] of steps) {
    const got = stepTo(v, dir, step, min, max);
    if (got !== want) throw new Error(`stepTo(${v}, ${dir}, ${step}) is ${got}, not ${want}`);
  }
  for (const [n, want] of [[2, 400], [3, 120], [9, 120], [10, 60], [29, 60], [30, 30], [99, 30]])
    if (holdDelay(n) !== want) throw new Error(`holdDelay(${n}) is not ${want}`);
  return 'number ok';
}
