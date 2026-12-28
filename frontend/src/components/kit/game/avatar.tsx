'use client';
/**
 * A person's face: their photo, or the lifter they picked.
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

export function Avatar({ person, size = 44, live }: { person: Person; size?: number; live?: boolean }) {
  // The URL that failed, not a flag: a new photo gets its own chance.
  const [broken, setBroken] = useState<string | null>(null);
  const photo = person.profileImage && person.profileImage !== broken ? person.profileImage : null;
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
          // The equipped border cosmetic, as a 3 px ring.
          ...(person.border && { border: '3px solid transparent', background: `linear-gradient(${COLOURS[lifter]}, ${COLOURS[lifter]}) padding-box, ${person.border} border-box` }),
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            // A server-rendered photo can fail before React is listening, so look on mount too.
            ref={(el) => { if (el?.complete && el.naturalWidth === 0) setBroken(photo); }}
            onError={() => setBroken(photo)}
            className="h-full w-full object-cover"
          />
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
      {live && <span className="sr-only">Training now</span>}
    </span>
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
