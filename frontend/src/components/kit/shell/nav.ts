'use client';
/**
 * Moving between screens: the hooks every screen uses instead of `router.push`.
 *
 * Why: going through them is what gives each screen the right Back and the
 * unsaved-changes question for free. The rules live in history.ts.
 */
import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { addGuard, back, go, install, setParent, watchUnload, type Guard } from './history';

/** The sheet a component is drawn in, so a guard inside it also guards its close. */
export const SheetScope = createContext<object | null>(null);

/** `replace` leaves no step to go back to. */
export function useGo(): (href: string, o?: { replace?: boolean }) => void {
  const router = useRouter();
  return useCallback(
    (href: string, o?: { replace?: boolean }) => {
      install(router);
      void go(href, o?.replace);
    },
    [router],
  );
}

/**
 * The back arrow of a page whose parent is `parent`. While mounted it also tells
 * the phone's Back where to go on a link opened cold. An empty parent does nothing.
 */
export function useBack(parent: string): () => void {
  const router = useRouter();
  useEffect(() => {
    if (!parent) return;
    install(router);
    return setParent(parent);
  }, [parent, router]);
  return useCallback(() => {
    if (!parent) return;
    install(router);
    void back(parent);
  }, [parent, router]);
}

/**
 * While `dirty`, leaving asks first: Back, the arrow, a tab, a link, closing the
 * sheet it sits in, and closing the browser tab.
 */
export function useUnsavedGuard(dirty: boolean): void {
  const scope = useContext(SheetScope);
  const guard = useRef<Guard>({ dirty, scope });
  useEffect(() => {
    install();
    return addGuard(guard.current);
  }, []);
  useEffect(() => {
    guard.current.dirty = dirty;
    watchUnload();
  }, [dirty]);
}
