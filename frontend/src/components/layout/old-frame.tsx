'use client';
/**
 * The new top bar around a tab page that has not been redrawn yet.
 *
 * A rewritten page uses the kit's `Screen` with its own `TopBar` and never this.
 * Delete the file when nothing imports it.
 */
import type { ReactNode } from 'react';
import OfflineBanner from '@/components/layout/offline-banner';
import { TopBar } from '@/components/kit/shell';

export default function OldFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh]" style={{ paddingBottom: 'calc(var(--k-dock, 0px) + 16px)' }}>
      {/* Pinned, as on the redrawn pages. */}
      <div className="kit sticky top-0 z-30 bg-page pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[480px]">
          <TopBar />
        </div>
      </div>
      <main id="main" className="mx-auto max-w-2xl px-4 py-4">
        {/* The old pages are stacks of h2s; the tab bar is already the visible label. */}
        <h1 className="sr-only">{title}</h1>
        <OfflineBanner />
        {children}
      </main>
    </div>
  );
}
