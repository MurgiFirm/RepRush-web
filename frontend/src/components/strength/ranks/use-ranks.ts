'use client';
/**
 * `GET /ranks/me` for the Strength screens, under its one cache key.
 *
 * Load-bearing: ranks are scaled against sex and bodyweight, so a change to
 * either asks again. Reloading right after saving would still send the old ones.
 */
import { useEffect, useRef } from 'react';
import { useLoad } from '@/components/kit';
import { ranksApi } from '@/lib/api/ranks';
import { useAuth } from '@/lib/auth-context';

export function useRanks() {
  const { user } = useAuth();
  const ranks = useLoad('ranks/me', () => ranksApi.overview(user));
  const size = `${user?.sex ?? ''}|${user?.weightKg ?? ''}`;
  const before = useRef(size);
  const { reload } = ranks;
  useEffect(() => {
    if (before.current === size) return;
    before.current = size;
    void reload();
  }, [size, reload]);
  return ranks;
}
