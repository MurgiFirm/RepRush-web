'use client';
/**
 * The three top bars: `TopBar` on tab pages, `BackBar` on the pages under them,
 * `StepBar` in setup.
 *
 * Why the numbers live in one store: every tab page draws its own `TopBar`, and
 * they must show the same level and balance without asking five times.
 * Load-bearing: until the numbers are known there are bones, never a 0.
 */
import { useContext, useEffect, useLayoutEffect, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { gameApi } from '@/lib/api';
import { STATS_CHANGED } from '@/lib/shell-stats';
import { useUnread } from '@/lib/use-unread';
import type { IconName } from '../types';
import { feel } from '../base/feel';
import { Flame, Spark } from '../base/small-art';
import { IconButton } from '../controls';
import { Avatar, Progress } from '../game';
import { Bone } from './load';
import { useBack, useGo } from './nav';
import { HeadingClaim } from './screen';

/** What `GET /gamification/me` says that the top bar draws. */
export type ShellStats = {
  level: { level: number; intoLevel: number; nextLevelXp: number };
  currency: number;
  avatar: { avatarId: string | null; profileImage: string | null; border: string };
  streak: { current: number; best: number; freezes: number };
};

/** The free plain border is the old app's ring, not a cosmetic to show. */
const PLAIN_BORDER = 'hsl(var(--border))';

let cache: { id: number; at: number; stats: ShellStats } | null = null;
let asking = false;
let again = false;
/** The numbers moved while no `TopBar` was there to hear it. */
let moved = false;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') window.addEventListener(STATS_CHANGED, () => { moved = true; });

function fetchStats(id: number) {
  if (asking) {
    again = true;
    return;
  }
  asking = true;
  moved = false;
  gameApi
    .me()
    .then((r) => {
      cache = { id, at: Date.now(), stats: r.data };
      listeners.forEach((l) => l());
    })
    .catch(() => {})
    .finally(() => {
      asking = false;
      // Something changed while the answer was on its way.
      if (again) {
        again = false;
        fetchStats(id);
      }
    });
}

const watchStats = (change: () => void) => {
  listeners.add(change);
  return () => { listeners.delete(change); };
};

function useStats(given?: ShellStats) {
  const { user } = useAuth();
  const id = user?.id;
  const held = useSyncExternalStore(watchStats, () => cache, () => null);
  useEffect(() => {
    if (given || !id) return;
    if (cache?.id !== id || moved) fetchStats(id);
    const now = () => fetchStats(id);
    const front = () => {
      if (!document.hidden && Date.now() - (cache?.at ?? 0) > 60_000) now();
    };
    const signal = () => {
      if (cache?.id !== id) now();
    };
    window.addEventListener(STATS_CHANGED, now);
    window.addEventListener('online', signal);
    document.addEventListener('visibilitychange', front);
    return () => {
      window.removeEventListener(STATS_CHANGED, now);
      window.removeEventListener('online', signal);
      document.removeEventListener('visibilitychange', front);
    };
  }, [given, id]);
  return { user, stats: given ?? (held && held.id === id ? held.stats : null) };
}

/** A figure on the bar that goes somewhere. A real link, so it can be long-pressed. */
function Tap({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  const go = useGo();
  const follow = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    feel('tick');
    go(href);
  };
  return (
    <a href={href} onClick={follow} aria-label={label} className="k-press flex min-h-11 min-w-0 items-center gap-1 rounded-small font-black tabular-nums">
      {children}
    </a>
  );
}

const short = (n: number) =>
  n >= 100_000 ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : n.toLocaleString('en-US');

/**
 * Who you are, your streak and your Spark, and one button: the bell unless
 * `action` is given. `stats` is for the kit page only.
 */
export function TopBar({
  action, stats: given,
}: {
  action?: { icon: IconName; label: string; href?: string; onPress?: () => void; badge?: number };
  stats?: ShellStats;
}) {
  const { user, stats } = useStats(given);
  const unread = useUnread();
  const level = stats?.level;

  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-2 px-5">
      {stats && level ? (
        <Tap href="/profile" label={`Your profile, level ${level.level}`}>
          <span className="flex items-center gap-2">
            <Avatar
              size={40}
              person={{
                name: user?.name ?? 'You',
                avatarId: stats.avatar.avatarId,
                profileImage: stats.avatar.profileImage,
                border: stats.avatar.border === PLAIN_BORDER ? null : stats.avatar.border,
              }}
            />
            <span className="flex flex-col gap-1">
              <span className="t-s">Lv.{level.level}</span>
              <span className="block w-[72px]">
                <Progress
                  size="small"
                  label="XP to the next level"
                  value={(level.intoLevel / level.nextLevelXp) * 100}
                />
              </span>
            </span>
          </span>
        </Tap>
      ) : (
        <div className="flex items-center gap-2" aria-busy="true">
          <Bone h={40} w={40} />
          <Bone h={20} w={72} round />
        </div>
      )}

      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4">
        {stats ? (
          <>
            <Tap href="/profile/calendar" label={`${stats.streak.current} day streak`}>
              <Flame />
              {short(stats.streak.current)}
            </Tap>
            <Tap href="/profile/store" label={`${stats.currency} Spark`}>
              <Spark />
              {short(stats.currency)}
            </Tap>
          </>
        ) : (
          <>
            <Bone h={20} w={40} round />
            <Bone h={20} w={52} round />
          </>
        )}
        {action ? (
          <IconButton {...action} />
        ) : (
          <span className="relative flex">
            <IconButton icon="bell" label={unread ? `Notifications, ${unread} new` : 'Notifications'} href="/notifications" />
            {unread > 0 && (
              <span aria-hidden className="pointer-events-none absolute -right-1 -top-1 min-w-5 rounded-full bg-rush px-1 text-center text-xs font-black leading-5 text-ink">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Arrow, title, and `end`. Without `parent` (and no `onBack`) there is no arrow:
 * the Profile tab. Inside a `Screen` the title is the page's `<h1>`.
 */
export function BackBar({ title, parent, end, onBack }: { title: string; parent?: string; end?: ReactNode; onBack?: () => void }) {
  const claim = useContext(HeadingClaim);
  useLayoutEffect(() => claim?.(), [claim]);
  const up = useBack(parent ?? '');
  const Title = claim ? 'h1' : 'div';
  return (
    <div className="flex min-h-14 items-center justify-between gap-[8px] px-[20px]">
      {parent || onBack ? (
        <IconButton icon="back" label="Back" onPress={onBack ?? up} />
      ) : (
        <span className="w-11 shrink-0" />
      )}
      <Title className="t-d3 ks-fit min-w-0 flex-1 truncate text-center">{title}</Title>
      {end ?? <span className="w-11 shrink-0" />}
    </div>
  );
}

/** Setup's bar: the arrow and how far along, 0 to 100. */
export function StepBar({ value, onBack, end }: { value: number; onBack: () => void; end?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-4 px-5">
      <IconButton icon="back" label="Back" onPress={onBack} />
      <div className="min-w-0 flex-1">
        <Progress value={value} label="Setup progress" />
      </div>
      {end}
    </div>
  );
}
