'use client';
/**
 * What the screen's surroundings are doing: signal, outbox, login, less motion,
 * window size and the on-screen keyboard.
 */
import { useEffect, useState, useSyncExternalStore, useRef } from 'react';
import { pendingCount, subscribe } from '@/lib/offline';
import { loginGone } from './saved';

/** `pending` counts writes still on this phone; `needsLogin` means they cannot be sent until the person logs in. */
export function useOnline(): { online: boolean; pending: number; needsLogin: boolean } {
  const [state, setState] = useState({ online: true, pending: 0, needsLogin: false });
  useEffect(() => {
    const read = () => setState({ online: navigator.onLine, pending: pendingCount(), needsLogin: loginGone() });
    read();
    const stop = subscribe(read);
    const events = ['online', 'offline', 'storage', 'focus'];
    events.forEach((e) => window.addEventListener(e, read));
    return () => {
      stop();
      events.forEach((e) => window.removeEventListener(e, read));
    };
  }, []);
  return state;
}

const watchCalm = (change: () => void) => {
  const seen = new MutationObserver(change);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => seen.disconnect();
};

/** True when the phone or the person asked for less motion: `calm` on <html>, set by KitBoot. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(watchCalm, () => document.documentElement.classList.contains('calm'), () => false);
}

/** A media query, false until the page is on the phone. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (change) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Brings the focused field up above whatever is docked over the keyboard. */
function reveal() {
  const field = document.activeElement as HTMLElement | null;
  if (!field?.matches('input, textarea, [contenteditable="true"]')) return;
  if (field.closest('.ks-layer')) return field.scrollIntoView({ block: 'nearest' });
  const foot = document.querySelector('.ks-foot');
  const limit = foot ? foot.getBoundingClientRect().top : (window.visualViewport?.height ?? window.innerHeight);
  const over = field.getBoundingClientRect().bottom + 8 - limit;
  if (over > 0) window.scrollBy(0, over);
}

/**
 * Keeps `--k-kb` (the keyboard's height) and `ks-kb` on <html>. Over 150 px
 * hidden counts as a keyboard; a pinch zoom does not. Returns the undo.
 */
export function watchKeyboard(): () => void {
  const view = window.visualViewport;
  if (!view) return () => {};
  const root = document.documentElement;
  const read = () => {
    const hidden = window.innerHeight - view.height;
    const open = view.scale < 1.05 && hidden > 150;
    root.style.setProperty('--k-kb', open ? `${Math.max(0, Math.round(hidden - view.offsetTop))}px` : '0px');
    root.classList.toggle('ks-kb', open);
    if (open) requestAnimationFrame(reveal);
  };
  const focus = () => {
    if (root.classList.contains('ks-kb')) window.setTimeout(reveal, 100);
  };
  view.addEventListener('resize', read);
  view.addEventListener('scroll', read);
  document.addEventListener('focusin', focus);
  return () => {
    view.removeEventListener('resize', read);
    view.removeEventListener('scroll', read);
    document.removeEventListener('focusin', focus);
  };
}

/** Tells toasts how tall the foot on this page is, so they sit above its button. */
export function useFootHeight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const measure = new ResizeObserver(() => root.style.setProperty('--ks-foot', `${ref.current?.offsetHeight ?? 0}px`));
    measure.observe(ref.current!, { box: 'border-box' });
    return () => {
      measure.disconnect();
      root.style.removeProperty('--ks-foot');
    };
  }, []);
  return ref;
}
