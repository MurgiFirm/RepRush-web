'use client';
/**
 * Chips: one alone, a row to choose one from, or a set to choose many from.
 *
 * Load-bearing: in a row of one choice the fill slides to the chosen chip, else
 * it fades; the role says which kind of choice it is (radio or pressed), which is
 * all a screen reader hears.
 */
import { motion } from 'framer-motion';
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { IconName } from '../types';
import { Icon } from '../base/icon';
import { feel } from '../base/feel';
import { lessMotion, pop } from '../base/motion';
import { groupKeys, useTabStop } from './roving';
import { usePress } from './press';
import { snap } from './snap';

type Item<V> = { value: V; label: string; icon?: IconName };

/** 36 px to see; the pseudo-element makes it 44 to press. */
const face = (on: boolean | undefined, wrap: boolean) =>
  cn(
    'kc-chip kc-scale relative inline-flex min-h-9 max-w-full shrink-0 select-none items-center justify-center gap-1.5 rounded-[1.125rem] border-2 border-line px-3.5 py-1 t-s font-bold after:absolute after:inset-x-0 after:-inset-y-1.5',
    wrap ? '[overflow-wrap:anywhere]' : 'whitespace-nowrap',
    on ? 'text-page' : 'text-fg',
  );

function Face({ on, icon, pill, children }: { on?: boolean; icon?: IconName; pill?: string; children: ReactNode }) {
  return (
    <>
      {pill ? (
        on && <motion.span aria-hidden layoutId={pill} transition={snap()} className="absolute -inset-0.5 rounded-[1.125rem] bg-fg" />
      ) : (
        <span aria-hidden className={cn('kc-fade absolute -inset-0.5 rounded-[1.125rem] bg-fg', on ? 'opacity-100' : 'opacity-0')} />
      )}
      {icon && <span className="relative flex"><Icon name={icon} size={16} /></span>}
      <span className="relative min-w-0">{children}</span>
    </>
  );
}

/** A chip with its own tap lock, so two chips tapped quickly both answer. */
function Tap({
  onPress, on, icon, wrap, ticked, pill, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  onPress: () => void;
  on?: boolean;
  icon?: IconName;
  wrap: boolean;
  ticked?: boolean;
  /** Shared by a row, so the fill travels between its chips. */
  pill?: string;
}) {
  const press = usePress({ onPress: () => { feel('tick'); onPress(); } });
  return (
    <button {...rest} type="button" data-kc-item onClick={press.run} className={face(on, wrap)}>
      <Face on={on} pill={pill} icon={ticked ? undefined : icon}>
        <span className="flex items-center gap-1.5">
          {ticked && <motion.span {...pop()} className="flex"><Icon name="check" size={16} /></motion.span>}
          {children}
        </span>
      </Face>
    </button>
  );
}

/** Without `onPress` it is a label, not a control. */
export function Chip({ children, on, onPress, icon }: { children: ReactNode; on?: boolean; onPress?: () => void; icon?: IconName }) {
  if (!onPress) return <span className={face(on, true)}><Face on={on} icon={icon}>{children}</Face></span>;
  return (
    <Tap onPress={onPress} on={on} icon={icon} wrap aria-pressed={on}>
      {children}
    </Tap>
  );
}

/** One of many. Scrolls sideways to the screen edge, or breaks lines with `wrap`. */
export function ChipRow<V>({
  label, items, value, onChange, wrap = false,
}: {
  label: string;
  items: Item<V>[];
  value: V | null;
  onChange: (v: V) => void;
  wrap?: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  const pill = useId();
  const seen = useRef(false);
  const chosen = items.findIndex((i) => i.value === value);

  // Keep the chosen one in view: at once on arrival, gliding after that.
  useEffect(() => {
    const el = row.current;
    const chip = el?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el || !chip || wrap) return;
    const box = el.getBoundingClientRect();
    const at = chip.getBoundingClientRect();
    if (at.left < box.left + 20 || at.right > box.right - 20) {
      el.scrollTo({
        left: el.scrollLeft + at.left - box.left - (box.width - at.width) / 2,
        behavior: seen.current && !lessMotion() ? 'smooth' : 'auto',
      });
    }
    seen.current = true;
  }, [chosen, wrap]);

  return (
    // `layoutScroll`: the pill lands right after a sideways scroll.
    <motion.div
      layoutScroll
      ref={row}
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => groupKeys(e, (i) => onChange(items[i].value))}
      className={cn('flex gap-2', wrap ? 'flex-wrap' : 'kc-chiprow')}
    >
      {items.map((item, i) => (
        <Tap
          key={String(item.value)}
          role="radio"
          aria-checked={i === chosen}
          tabIndex={i === Math.max(0, chosen) ? 0 : -1}
          on={i === chosen}
          icon={item.icon}
          wrap={wrap}
          pill={pill}
          onPress={() => onChange(item.value)}
        >
          {item.label}
        </Tap>
      ))}
    </motion.div>
  );
}

/** Many at once, with ticks. Always breaks lines, so every choice is in sight. */
export function ChipSet<V>({
  label, items, value, onChange,
}: {
  label: string;
  items: Item<V>[];
  value: V[];
  onChange: (v: V[]) => void;
}) {
  const { stop, setStop } = useTabStop(items.map((i) => i.value), value);
  const toggle = (v: V) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const layout = JSON.stringify(value);

  return (
    <div role="group" aria-label={label} onKeyDown={(e) => groupKeys(e)} className="flex flex-wrap gap-2">
      {items.map((item, i) => {
        const on = value.includes(item.value);
        return (
          // The tick widens a chip; the others glide to their new places.
          <motion.span key={String(item.value)} layout="position" layoutDependency={layout} transition={snap()} className="flex max-w-full">
            <Tap
              aria-pressed={on}
              tabIndex={i === stop ? 0 : -1}
              onFocus={() => setStop(item.value)}
              on={on}
              icon={item.icon}
              ticked={on}
              wrap
              onPress={() => toggle(item.value)}
            >
              {item.label}
            </Tap>
          </motion.span>
        );
      })}
    </div>
  );
}
