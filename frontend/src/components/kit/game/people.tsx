'use client';
/**
 * A person as a row: in a list of friends, or on a board.
 *
 * Load-bearing: a masked person on a board is passed no `href` or `onPress`, and
 * then the row is not a button at all.
 */
import type { ReactNode } from 'react';
import type { Rank } from '@/lib/ranks';
import { shownRank } from '@/lib/ranks';
import { cn } from '@/lib/utils';
import type { Person, Press } from '../types';
import { Avatar } from './avatar';
import { num } from './format';
import { RankPlate } from './rank';
import { Tap } from './tap';

/**
 * Avatar, name, a second line and whatever `end` is.
 * The whole row is the target, but `end` stays outside the link, so a button
 * there is its own button.
 */
export function PersonRow({ person, sub, end, onPress, href }: Press & { person: Person; sub?: string; end?: ReactNode }) {
  const pressable = !!(onPress || href);
  return (
    <div className={cn('flex min-h-[52px] flex-wrap items-center gap-3', pressable && 'kg-press relative')}>
      <Tap
        onPress={onPress}
        href={href}
        // `.kg-tap` would scale only this half; the row's own press does it.
        className={cn('flex min-w-0 flex-[1_1_calc(60px+5rem)] flex-wrap items-center gap-3', pressable && 'kg-hit !transform-none after:absolute after:inset-0')}
      >
        <span aria-hidden className="flex">
          <Avatar person={person} size={48} />
        </span>
        <span className="flex min-w-0 flex-[1_1_5rem] flex-col">
          <bdi className="line-clamp-2 text-left font-bold [overflow-wrap:anywhere]">{person.name}</bdi>
          {sub && <span className="t-s text-mute [overflow-wrap:anywhere]">{sub}</span>}
        </span>
      </Tap>
      {end && <div className="ml-auto max-w-full shrink-0 [&_a]:relative [&_a]:z-10 [&_button]:relative [&_button]:z-10">{end}</div>}
    </div>
  );
}

/** One place on a board. `me` is the red row. `value` is printed as given. */
export function BoardRow({
  place, person, rank, value, me, onPress, href,
}: Press & { place: number; person: Person; rank: Rank | null; value: string; me?: boolean }) {
  return (
    <div className="kg-sets">
      <Tap
        onPress={onPress}
        href={href}
        // Wraps only when large text leaves the name no room.
        className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 rounded-icon px-3 py-2 [@container(min-width:20rem)]:gap-x-3', me && 'bg-rush text-ink')}
      >
        <span className="t-d4 min-w-6 text-center tabular-nums">{num(place)}</span>
        <span aria-hidden className="flex">
          <Avatar person={person} size={42} />
        </span>
        <bdi className="line-clamp-2 min-w-0 flex-[1_1_4.5rem] text-left font-black [overflow-wrap:anywhere]">{person.name}</bdi>
        <span className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2 [@container(min-width:20rem)]:gap-3">
          <RankPlate rank={shownRank(rank)} size={34} />
          <span className="min-w-[48px] text-right font-black [@container(min-width:20rem)]:min-w-[64px]">{value}</span>
        </span>
      </Tap>
    </div>
  );
}
