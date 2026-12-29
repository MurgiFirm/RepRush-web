'use client';
/**
 * Button and IconButton (docs/v3/contracts/kit.md).
 *
 * Load-bearing: a press is the browser's own click, so it fires on release and
 * sliding off cancels. While busy the label stays in place, only unseen, so the
 * width and the accessible name do not change. Fills are Tailwind classes because
 * preflight clears button backgrounds after kit.css.
 */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { IconName, Press } from '../types';
import { Icon } from '../base/icon';
import { feel } from '../base/feel';
import { pop } from '../base/motion';
import { usePress } from './press';
import { Pressable } from './pressable';

export type ButtonProps = Press & {
  children: ReactNode;
  /** `rush` is the one main button on a screen. */
  kind?: 'rush' | 'chalk' | 'line' | 'quiet';
  size?: 'big' | 'small';
  icon?: IconName;
  submit?: boolean;
  disabled?: boolean;
  /** With `disabled`: looks off, stays reachable, and says this when tapped. */
  why?: string;
  /** The caller is saving: a spinner, and taps are ignored. */
  busy?: boolean;
  /** Shares a row with its neighbours. */
  grow?: boolean;
};

const KINDS = {
  rush: 'k-rush bg-rush text-ink',
  chalk: 'k-chalk bg-chalk text-ink',
  line: 'bg-line text-fg',
  quiet: 'text-fg',
};

export function Button({ children, kind = 'rush', size = 'big', icon, grow, disabled, why, busy, onPress, href, submit }: ButtonProps) {
  const hard = kind === 'rush' || kind === 'chalk';
  const press = usePress({
    href,
    disabled: disabled || busy,
    why: disabled ? why : undefined,
    onPress: () => {
      if (hard) feel('tick');
      return onPress?.();
    },
  });
  const spin = busy || press.spinning;

  return (
    <Pressable
      run={press.run}
      href={href}
      submit={submit}
      // Busy is not "off": the button keeps its look and its focus.
      disabled={disabled}
      why={why}
      aria-busy={busy || press.busy || undefined}
      className={cn(
        'k-press kc-btn relative flex shrink-0 max-w-full select-none items-center justify-center text-center [overflow-wrap:anywhere] font-black leading-tight',
        // Heights are minimums: the padding is for a label that wraps.
        size === 'big'
          ? 'min-h-14 rounded-btn px-[20px] py-2 text-[1.0625rem]'
          // Looks 40 px tall; the pseudo-element keeps the target at 44.
          : 'min-h-10 rounded-small px-[14px] py-1.5 text-sm after:absolute after:inset-x-0 after:-inset-y-0.5',
        disabled ? 'bg-raise text-mute' : KINDS[kind],
        // 5 px more below, so the label is centred above the hard edge.
        !disabled && hard && (size === 'big' ? 'pb-[13px]' : 'pb-[11px]'),
        grow && 'min-w-0 flex-1',
      )}
    >
      <span className={cn('flex min-w-0 items-center justify-center gap-[10px]', spin && 'opacity-0')}>
        {icon && <Icon name={icon} size={20} />}
        <span className="min-w-0">{children}</span>
      </span>
      {spin && <span className="kc-spinner k-loop absolute" aria-hidden />}
    </Pressable>
  );
}

export type IconButtonProps = Press & {
  icon: IconName;
  /** Its accessible name. */
  label: string;
  badge?: number;
  /** No box behind the icon. */
  plain?: boolean;
  disabled?: boolean;
};

export function IconButton({ icon, label, badge, plain, disabled, onPress, href }: IconButtonProps) {
  const press = usePress({ onPress, href, disabled });
  const count = badge && badge > 0 ? badge : 0;
  return (
    <Pressable
      run={press.run}
      href={href}
      disabled={disabled}
      aria-label={count ? `${label}, ${count} new` : label}
      aria-busy={press.busy || undefined}
      className={cn(
        'k-press kc-btn relative flex h-11 w-11 shrink-0 items-center justify-center rounded-icon',
        !plain && 'bg-raise',
        disabled ? 'text-mute' : 'text-fg',
      )}
    >
      <Icon name={icon} />
      {count > 0 && (
        // Keyed by the number, so a new one pops.
        <motion.span
          key={count}
          {...pop()}
          aria-hidden
          className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rush px-1 text-xs font-black leading-5 text-ink tabular-nums"
        >
          {count > 9 ? '9+' : count}
        </motion.span>
      )}
    </Pressable>
  );
}
