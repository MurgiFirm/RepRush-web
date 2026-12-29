'use client';
/**
 * A number with its name, two or three to a row.
 *
 * Load-bearing: a number is never cut or wrapped, and a word of its name is never
 * broken. Both step down the type sizes, and past the smallest shrink to the
 * width.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icon } from '../base/icon';
import type { IconName } from '../types';
import { Count } from './anim';

const FIGURE = ['t-d2', 't-d3', 't-d4'];
const NAME = ['t-s', 't-xs'];

/** The first of `steps` at which `el` is not wider than its box, else smaller still. */
function fit(el: HTMLElement, steps: string[]) {
  el.style.fontSize = '';
  for (const step of steps) {
    el.classList.remove(...steps);
    el.classList.add(step);
    if (el.scrollWidth <= el.clientWidth) return;
  }
  el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * el.clientWidth) / el.scrollWidth}px`;
}

/**
 * Holds `StatTile`s, all the same width. Large text wraps them onto more rows
 * rather than squeezing three into a narrow phone.
 */
export function TileRow({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 3.5rem), 1fr))' }}>
      {children}
    </div>
  );
}

/** `big` is a card with an optional icon; `small` is the bare figure and name, for inside a card. */
export function StatTile({
  value, label, icon, size = 'big',
}: {
  value: string;
  label: string;
  icon?: IconName | ReactNode;
  size?: 'big' | 'small';
}) {
  const tile = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const fitAll = () => {
      if (figure.current) fit(figure.current, FIGURE.slice(size === 'big' ? 0 : 1));
      if (name.current) fit(name.current, NAME);
    };
    let frame = 0;
    fitAll();
    // The next frame: resizing text inside the callback would loop the observer.
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitAll);
    };
    const watch = new ResizeObserver(later);
    if (tile.current) watch.observe(tile.current);
    void document.fonts.ready.then(later);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, label, size]);

  return (
    <div
      ref={tile}
      className={cn(
        'flex min-w-0 flex-col items-center text-center',
        size === 'big' && 'gap-1.5 rounded-card border-2 border-line bg-surface px-1.5 py-4',
      )}
    >
      {typeof icon === 'string' ? <Icon name={icon as IconName} size={26} /> : icon}
      <span ref={figure} className="block w-full whitespace-nowrap tabular-nums">
        <Count text={value} />
      </span>
      <span className="sr-only">, </span>
      <span ref={name} className="block w-full text-mute">{label}</span>
    </div>
  );
}
