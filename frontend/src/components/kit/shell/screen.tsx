'use client';
/**
 * The frame every screen sits in: a column of 480 px, the sticky top, the one
 * `<main>`, and a `foot` that can never cover the last row.
 *
 * Load-bearing: `foot` is in the flow and sticky, not fixed, so the page ends
 * above it. `--k-dock` (AppFrame) and `--k-kb` (keyboard) lift it over whatever
 * is below.
 */
import { createContext, useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { OfflineLine } from './load';
import { useFootHeight } from './hooks';

/** A `BackBar` claims the page's heading through this. */
export const HeadingClaim = createContext<(() => () => void) | null>(null);

const GAPS = { tight: 'gap-3', normal: 'gap-4', loose: 'gap-5' };
const TONES = { page: '', edge: 'ks-edge', dark: 'ks-dark' };

/** Screens seen since the app opened: coming back does not replay the entrance. */
const seen = new Set<string>();

function Foot({ children }: { children: ReactNode }) {
  const ref = useFootHeight();
  return (
    <div ref={ref} className="ks-foot sticky z-20 flex flex-col gap-3 bg-page px-5 pt-5">
      {children}
    </div>
  );
}

export function Screen({
  title, top, foot, gap = 'normal', bleed, tone = 'page', center, offlineLine = true, children,
}: {
  title: string;
  top?: ReactNode;
  foot?: ReactNode;
  gap?: 'tight' | 'normal' | 'loose';
  bleed?: boolean;
  /** `edge` is the deep red interlude, `dark` the near-black tour. */
  tone?: 'page' | 'edge' | 'dark';
  center?: boolean;
  /** `false` on a screen whose whole point is that there is no signal. */
  offlineLine?: boolean;
  children: ReactNode;
}) {
  const [claims, setClaims] = useState(0);
  const [mounted, setMounted] = useState(false);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  useLayoutEffect(() => setMounted(true), []);
  const [first] = useState(() => !seen.has(title));
  useEffect(() => {
    seen.add(title);
    const name = `${title} · RepRush`;
    document.title = name;
    // Next writes its own title back after a navigation.
    const keep = new MutationObserver(() => {
      if (document.title !== name) document.title = name;
    });
    keep.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => keep.disconnect();
  }, [title]);

  return (
    <div className={cn('kit flex min-h-[100dvh] flex-col', TONES[tone])}>
      <div className="ks-column mx-auto flex w-full max-w-[480px] flex-1 flex-col">
        <HeadingClaim.Provider value={claim}>
          <div className="ks-top sticky top-0 z-20 bg-page">
            {top}
            {offlineLine && <OfflineLine />}
          </div>
        </HeadingClaim.Provider>
        <main
          id="main"
          className={cn(
            'flex flex-1 flex-col pb-6 pt-2',
            GAPS[gap],
            !bleed && 'px-5',
            center && 'justify-center',
            first && 'ks-first',
          )}
        >
          {mounted && claims === 0 && <h1 className="sr-only">{title}</h1>}
          {children}
        </main>
        {foot && <Foot>{foot}</Foot>}
      </div>
    </div>
  );
}
