'use client';
/**
 * A row you can tap: a link when it goes somewhere, a button when it does
 * something, and a plain box when it does neither.
 *
 * Why here: rows and cards are A2's and being built at the same time, so the
 * game parts carry their own few lines. Not exported from the kit.
 */
import type { MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { feel } from '../base/feel';
import { useGo } from '../shell/nav';
import type { Press } from '../types';

export function Tap({ onPress, href, className, children }: Press & { className?: string; children: ReactNode }) {
  const go = useGo();
  const press = () => {
    feel('tick');
    void onPress?.();
  };

  if (href) {
    const follow = (e: MouseEvent) => {
      // A modified click means "open elsewhere": leave that to the browser.
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      press();
      go(href);
    };
    return <a href={href} onClick={follow} className={cn('kg-tap', className)}>{children}</a>;
  }
  if (onPress)
    return <button type="button" onClick={press} className={cn('kg-tap w-full text-left', className)}>{children}</button>;
  return <div className={className}>{children}</div>;
}
