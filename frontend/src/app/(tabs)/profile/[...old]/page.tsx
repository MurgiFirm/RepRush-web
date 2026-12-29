'use client';
/**
 * The old profile panels that have no new page yet, at `/profile/<name>`.
 *
 * Why a catch-all: a real `profile/<name>/page.tsx` always wins over it, so an old
 * panel disappears the moment its replacement exists, with nothing to edit here.
 */
import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import OldPage from '../old-page';

const OLD = [
  'health', 'consumables', 'routines', 'exercises', 'settings', 'feedback', 'feedback-admin',
  'store', 'inventory', 'statistics', 'quests', 'medals', 'reactions',
];

/** New names for old panels, until their own pages land. */
const AS: Record<string, string> = {
  stats: 'statistics', lifts: 'exercises', 'health/supplements': 'consumables',
  levels: 'quests', titles: 'inventory',
};

export default function OldProfileViews({ params }: { params: { old: string[] } }) {
  const path = params.old.join('/');
  if (path === 'edit') redirect('/profile/edit');
  // ponytail: the old progress page stands in for both until they are drawn.
  if (path === 'history' || path === 'calendar') redirect('/progress');
  const name = Object.hasOwn(AS, path) ? AS[path] : path;
  if (!OLD.includes(name)) notFound();
  return (
    // The panels read `from` and `routine` from the address themselves.
    <Suspense fallback={null}>
      <OldPage view={name} />
    </Suspense>
  );
}
