'use client';
/**
 * The element behind anything tappable: a real link when it goes somewhere, so it
 * can be long-pressed and opened in a new tab, else a button.
 *
 * Load-bearing: it acts on `click`, never on pointerdown, so sliding off cancels
 * and Enter and Space work for free. Off with a reason keeps the element
 * reachable (`aria-disabled`), or nobody could ever hear the reason.
 */
import type { ButtonHTMLAttributes, MouseEvent } from 'react';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled' | 'type'> & {
  /** `run` from `usePress`. */
  run: () => boolean;
  href?: string;
  submit?: boolean;
  disabled?: boolean;
  why?: string;
};

export function Pressable({ run, href, submit, disabled, why, children, ...rest }: Props) {
  if (href && !disabled) {
    const follow = (e: MouseEvent) => {
      // A modified click means "open elsewhere": leave that to the browser.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      run();
    };
    return (
      <a {...(rest as object)} href={href} onClick={follow}>
        {children}
      </a>
    );
  }
  return (
    <button
      {...rest}
      type={submit ? 'submit' : 'button'}
      disabled={disabled && !why}
      aria-disabled={(disabled && !!why) || undefined}
      // A refused press must not submit the form either.
      onClick={(e) => { if (!run()) e.preventDefault(); }}
    >
      {children}
    </button>
  );
}
