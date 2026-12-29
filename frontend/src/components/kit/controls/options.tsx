'use client';
/**
 * The big answer cards: pick one (`OptionList`) or several (`OptionSet`).
 *
 * Load-bearing: nothing moves on by itself, the screen's button does that. A
 * locked card stays reachable and says why, and can never be chosen.
 */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { IconName } from '../types';
import { Icon } from '../base/icon';
import { feel } from '../base/feel';
import { pop } from '../base/motion';
import { toast } from '../shell/toast';
import { groupKeys, useTabStop } from './roving';
import { usePress } from './press';

export type Option<V> = {
  value: V;
  title: string;
  sub?: string;
  icon?: IconName;
  art?: ReactNode;
  /** Why it cannot be picked yet. */
  locked?: string;
};

function Card<V>({
  option, on, role, tabIndex, onFocus, onPick,
}: {
  option: Option<V>;
  on: boolean;
  role: 'radio' | 'checkbox';
  tabIndex: number;
  onFocus?: () => void;
  onPick: () => void;
}) {
  const { title, sub, icon, art, locked } = option;
  const press = usePress({
    onPress: () => {
      if (locked) {
        feel('no');
        toast(locked);
        return;
      }
      feel('tick');
      onPick();
    },
  });
  return (
    <button
      type="button"
      data-kc-item
      role={role}
      aria-checked={on}
      aria-disabled={locked ? true : undefined}
      tabIndex={tabIndex}
      onFocus={onFocus}
      onClick={press.run}
      className={cn(
        'kc-scale relative flex min-h-16 w-full select-none items-center gap-[12px] rounded-card border-2 bg-surface px-[16px] py-3 text-left [overflow-wrap:anywhere]',
        locked ? 'border-dashed border-line' : 'border-line',
      )}
    >
      {/* Chosen: the fill and the red edge fade in over the card. */}
      <span aria-hidden className={cn('kc-fade absolute -inset-0.5 rounded-card border-2 border-rush bg-raise', on ? 'opacity-100' : 'opacity-0')} />
      {locked ? (
        <span className="relative flex text-mute"><Icon name="lock" /></span>
      ) : art ? (
        <span className="relative flex shrink-0">{art}</span>
      ) : icon ? (
        <span className="relative flex"><Icon name={icon} size={26} /></span>
      ) : null}
      <span className="relative flex min-w-0 flex-1 flex-col">
        <span className={cn('font-black leading-[1.4]', locked && 'text-mute')}>{title}</span>
        {sub && <span className="t-s text-mute">{sub}</span>}
        {locked && <span className="t-s text-mute">{locked}</span>}
      </span>
      {on && !locked && (
        <motion.span {...pop()} aria-hidden className="relative flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-rush text-ink">
          <Icon name="check" size={18} />
        </motion.span>
      )}
    </button>
  );
}

export function OptionList<V>({
  label, options, value, onChange,
}: {
  label: string;
  options: Option<V>[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  const chosen = options.findIndex((o) => o.value === value);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      // Arriving on a locked card only focuses it.
      onKeyDown={(e) => groupKeys(e, (i) => { if (!options[i].locked) onChange(options[i].value); })}
      className="flex flex-col gap-3"
    >
      {options.map((o, i) => (
        <Card
          key={String(o.value)}
          option={o}
          on={i === chosen}
          role="radio"
          tabIndex={i === Math.max(0, chosen) ? 0 : -1}
          onPick={() => onChange(o.value)}
        />
      ))}
    </div>
  );
}

export function OptionSet<V>({
  label, options, value, onChange,
}: {
  label: string;
  options: Option<V>[];
  value: V[];
  onChange: (v: V[]) => void;
}) {
  const { stop, setStop } = useTabStop(options.map((o) => o.value), value);
  return (
    <div role="group" aria-label={label} onKeyDown={(e) => groupKeys(e)} className="flex flex-col gap-3">
      {options.map((o, i) => (
        <Card
          key={String(o.value)}
          option={o}
          on={value.includes(o.value)}
          role="checkbox"
          tabIndex={i === stop ? 0 : -1}
          onFocus={() => setStop(o.value)}
          onPick={() => onChange(value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value])}
        />
      ))}
    </div>
  );
}
