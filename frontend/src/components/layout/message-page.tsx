'use client';
/**
 * A whole screen that is one message: Rep, a title, a line, and the way out at
 * the foot. Used where there is no page to show (not found, broken, offline).
 *
 * Not the kit's `EmptyState`: the design draws Rep much bigger here and pins
 * the buttons to the bottom (screens `notfound`, `oops`, `offline`).
 */
import type { ReactNode } from 'react';
import { Screen } from '@/components/kit/shell';
import { useMedia } from '@/components/kit/shell/hooks';
import { Rep } from '@/components/kit/base/rep';
import type { Pose } from '@/components/kit/types';

export default function MessagePage({
  pose, height, title, body, note, offlineLine, children,
}: {
  pose: Pose;
  /** Rep's height in the design; she shrinks on short screens. */
  height: number;
  title: string;
  body: string;
  /** Small print under the line. */
  note?: string;
  /** Passed to `Screen`. */
  offlineLine?: boolean;
  /** The buttons, main one first. */
  children: ReactNode;
}) {
  const short = useMedia('(max-height: 640px)');
  const turned = useMedia('(max-height: 479px) and (max-width: 899px)');
  return (
    <Screen title={title} foot={children} offlineLine={offlineLine}>
      <div className={`flex flex-col items-center gap-4 text-center ${turned ? 'pt-2' : short ? 'pt-6' : 'pt-[96px]'}`}>
        <Rep pose={pose} height={turned ? 110 : short ? 190 : height} eager />
        <h2 className="t-d1 ks-fit max-w-full [overflow-wrap:anywhere]">{title}</h2>
        <p className="max-w-full text-mute [overflow-wrap:anywhere]">{body}</p>
        {note && <p className="t-xs max-w-full text-mute [overflow-wrap:anywhere]">{note}</p>}
      </div>
    </Screen>
  );
}
