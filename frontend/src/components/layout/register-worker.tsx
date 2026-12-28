'use client';

/**
 * Registers the service worker, which is what lets the app open with no signal.
 *
 * Why it exists: next-pwa only injects its own registration into the pages
 * router, so under `app/` nothing registered the worker unless someone turned
 * notifications on. Production only: `sw.js` is written by the build.
 */
import { useEffect } from 'react';

export default function RegisterWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    // A refused registration (private window, blocked storage) only costs offline start-up.
    navigator.serviceWorker?.register('/sw.js').catch(() => undefined);
  }, []);
  return null;
}
