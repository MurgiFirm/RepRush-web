'use client';
/**
 * Arrow keys for a group of choices: one Tab stop, arrows move inside it.
 *
 * Why one helper: chips, tabs and option cards must answer the keyboard alike
 * (case 100). Items mark themselves with `data-kc-item`.
 */
import { useState, type KeyboardEvent } from 'react';

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * The group's `onKeyDown`. Home and End jump, arrows wrap. `choose` is for
 * single choice, where arriving picks; leave it out where arrows only move.
 */
export function groupKeys(e: KeyboardEvent<HTMLElement>, choose?: (index: number) => void): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-kc-item]'));
  const at = items.indexOf(e.target as HTMLElement);
  if (at < 0) return;
  let next: number;
  if (e.key === 'Home') next = 0;
  else if (e.key === 'End') next = items.length - 1;
  else if (STEP[e.key]) next = (at + STEP[e.key] + items.length) % items.length;
  else return;
  e.preventDefault();
  items[next].focus();
  choose?.(next);
}

/**
 * Which item of a many-choice group is the Tab stop: the last one focused, else
 * the first chosen, else the first.
 */
export function useTabStop(values: unknown[], chosen: unknown[]) {
  const [last, setLast] = useState<unknown>(undefined);
  let stop = values.indexOf(last);
  if (stop < 0) stop = values.findIndex((v) => chosen.includes(v));
  return { stop: Math.max(0, stop), setStop: (v: unknown) => setLast(() => v) };
}
