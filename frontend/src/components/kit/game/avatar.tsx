'use client';
/**
 * A person's face: their photo, or the lifter they picked, small (`Avatar`) or
 * as the wide coloured card (`Portrait`).
 *
 * Load-bearing: `users.avatarId` still holds the old mascot's names in existing
 * accounts, so `lifterOf` maps them for good; nobody's row is rewritten.
 */
import { useState } from 'react';
import type { Lifter, Person } from '../types';
import { SIZES } from '../base/rep';

const COLOURS: Record<Lifter, string> = {
  dev: '#FFD9B8', nia: '#FFD166', leo: '#BFE8E2', mara: '#FFB3C0', omar: '#C9C4F4', yuki: '#BFE0FF',
};
const OLD: Record<string, Lifter> = { idle: 'dev', cheer: 'nia', flex: 'omar', fire: 'leo', sleep: 'yuki', sad: 'mara' };

/** Anything unknown, new or old, is dev. */
export function lifterOf(avatarId: string | null | undefined): Lifter {
  const id = avatarId ?? '';
  if (Object.hasOwn(COLOURS, id)) return id as Lifter;
  return Object.hasOwn(OLD, id) ? OLD[id] : 'dev';
}

/** The photo to show, or null once it has failed; `check` goes on the img. */
function usePhoto(url: string | null | undefined) {
  // The URL that failed, not a flag: a new photo gets its own chance.
  const [broken, setBroken] = useState<string | null>(null);
  const photo = url && url !== broken ? url : null;
  const check = {
    // A server-rendered photo can fail before React is listening, so look on mount too.
    ref: (el: HTMLImageElement | null) => {
      if (el?.complete && el.naturalWidth === 0) setBroken(photo);
    },
    onError: () => setBroken(photo),
  };
  return [photo, check] as const;
}

/**
 * Decorative beside a name. `live` adds the green dot and says
 * "<name>, training now" to screen readers.
 */
export function Avatar({ person, size = 44, live }: { person: Person; size?: number; live?: boolean }) {
  const [photo, check] = usePhoto(person.profileImage);
  const lifter = lifterOf(person.avatarId);
  const [w, h] = SIZES[`av-${lifter}`];
  const tall = Math.round(size * 0.92);
  const radius = size * 0.32;

  return (
    <span className="relative inline-block shrink-0 align-middle" style={{ width: size, height: size }}>
      <span
        className="flex h-full w-full items-end justify-center overflow-hidden"
        style={{
          borderRadius: radius,
          background: COLOURS[lifter],
          // The equipped border cosmetic, as a 2 px frame.
          ...(person.border && { border: '2px solid transparent', background: `linear-gradient(${COLOURS[lifter]}, ${COLOURS[lifter]}) padding-box, ${person.border} border-box` }),
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" {...check} className="h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/rep/av-${lifter}.webp`}
            alt=""
            draggable={false}
            loading="lazy"
            style={{ height: tall, width: Math.round((tall * w) / h), maxWidth: 'none' }}
          />
        )}
      </span>
      {live && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-page bg-done" />}
      {live && <span className="sr-only">{`${person.name}, training now`}</span>}
    </span>
  );
}

/**
 * The wide lifter card: `banner` (any CSS background) or else the lifter's own
 * colour, the figure standing on the bottom edge. A photo covers both.
 */
export function Portrait({ person, height = 180, banner }: { person: Person; height?: number; banner?: string | null }) {
  const [photo, check] = usePhoto(person.profileImage);
  const lifter = lifterOf(person.avatarId);
  return (
    <div
      role="img"
      aria-label={person.name}
      className="relative flex w-full items-end justify-center overflow-hidden rounded-hero"
      style={{ height, background: banner || COLOURS[lifter] }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" {...check} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/rep/av-${lifter}.webp`}
          alt=""
          draggable={false}
          loading="lazy"
          className="max-w-full object-contain object-bottom"
          style={{ height: height - 10 }}
        />
      )}
    </div>
  );
}

export function __selfcheck(): string {
  const cases: [string | null, Lifter][] = [
    [null, 'dev'], ['', 'dev'], ['nope', 'dev'], ['toString', 'dev'], ['nia', 'nia'],
    ['idle', 'dev'], ['cheer', 'nia'], ['flex', 'omar'], ['fire', 'leo'], ['sleep', 'yuki'], ['sad', 'mara'],
  ];
  for (const [id, want] of cases)
    if (lifterOf(id) !== want) throw new Error(`avatar: "${id}" should be ${want}`);
  return 'avatar ok';
}
