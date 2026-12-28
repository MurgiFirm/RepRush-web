'use client';
/**
 * Button and IconButton (docs/v3/contracts/kit.md).
 *
 * First version, from P1-A1: the look, `onPress`, `href`, `disabled`, `submit`.
 * Not yet: `why`, `busy` and the double-tap lock (P1-A2). The props are already
 * the full contract, so no import changes later.
 *
 * Load-bearing: a press is the browser's own click, so it fires on release and
 * sliding off cancels. Fills are Tailwind classes because preflight clears
 * button backgrounds after kit.css.
 */
import type { MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { IconName, Press } from '../types';
import { Icon } from '../base/icon';
import { feel } from '../base/feel';
import { useGo } from '../shell/nav';

export type ButtonProps = Press & {
  children: ReactNode;
  /** `rush` is the one main button on a screen. */
  kind?: 'rush' | 'chalk' | 'line' | 'quiet';
  size?: 'big' | 'small';
  icon?: IconName;
  submit?: boolean;
  disabled?: boolean;
  why?: string;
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

/** A real link when it goes somewhere, so it can be read and long-pressed as one. */
function Pressable({
  onPress, href, submit, disabled, feeling, className, label, children,
}: Press & {
  submit?: boolean;
  disabled?: boolean;
  feeling: 'tick' | 'commit';
  className: string;
  label?: string;
  children: ReactNode;
}) {
  const go = useGo();
  const press = () => {
    feel(feeling);
    void onPress?.();
  };

  if (href && !disabled) {
    const follow = (e: MouseEvent) => {
      // A modified click means "open elsewhere": leave that to the browser.
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      press();
      go(href);
    };
    return (
      <a href={href} onClick={follow} className={className} aria-label={label}>
        {children}
      </a>
    );
  }
  return (
    <button type={submit ? 'submit' : 'button'} onClick={press} disabled={disabled} className={className} aria-label={label}>
      {children}
    </button>
  );
}

export function Button({ children, kind = 'rush', size = 'big', icon, grow, disabled, onPress, href, submit }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      href={href}
      submit={submit}
      disabled={disabled}
      feeling={kind === 'rush' ? 'commit' : 'tick'}
      className={cn(
        'k-press relative flex shrink-0 max-w-full select-none items-center justify-center gap-2.5 text-center [overflow-wrap:anywhere] font-black leading-tight',
        // Heights are minimums: the padding is for a label that wraps.
        size === 'big'
          ? 'min-h-14 rounded-btn px-5 py-2 text-[1.0625rem]'
          // Looks 40 px tall; the pseudo-element keeps the target at 44.
          : 'min-h-10 rounded-small px-3.5 py-1.5 text-sm after:absolute after:inset-x-0 after:-inset-y-0.5',
        disabled ? 'bg-raise text-mute' : KINDS[kind],
        // 5 px more below, so the label is centred above the hard edge.
        !disabled && (kind === 'rush' || kind === 'chalk') && (size === 'big' ? 'pb-[13px]' : 'pb-[11px]'),
        grow && 'min-w-0 flex-1',
      )}
    >
      {icon && <Icon name={icon} size={20} />}
      {children}
    </Pressable>
  );
}

export type IconButtonProps = Press & {
  icon: IconName;
  label: string;
  badge?: number;
  /** No box behind the icon. */
  plain?: boolean;
  disabled?: boolean;
};

export function IconButton({ icon, label, badge, plain, disabled, onPress, href }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      href={href}
      disabled={disabled}
      feeling="tick"
      label={badge ? `${label}, ${badge} new` : label}
      className={cn(
        'k-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-icon',
        !plain && 'bg-raise',
        disabled ? 'text-mute' : 'text-fg',
      )}
    >
      <Icon name={icon} />
      {!!badge && (
        <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rush px-1 text-xs font-black leading-5 text-ink">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Pressable>
  );
}
