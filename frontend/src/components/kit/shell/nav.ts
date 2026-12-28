'use client';
/**
 * Moving between screens.
 *
 * Why a hook over `router.push`: P1-A3 adds the unsaved-changes guard here, and
 * every screen already going through it gets the guard for free.
 */
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

/** `replace` leaves no step to go back to. */
export function useGo(): (href: string, o?: { replace?: boolean }) => void {
  const router = useRouter();
  return useCallback(
    (href: string, o?: { replace?: boolean }) => (o?.replace ? router.replace(href) : router.push(href)),
    [router],
  );
}
