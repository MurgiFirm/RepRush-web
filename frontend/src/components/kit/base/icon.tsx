/**
 * The kit's line icons and filled emblems.
 *
 * Why not lucide: the design draws its own set at one stroke weight.
 * Load-bearing: both are decorative (`aria-hidden`). Whatever holds one names
 * the action itself, as `IconButton`'s `label` does.
 */
import type { IconName } from '../types';
import { ICONS } from './icon-paths';
import { GLYPHS } from './glyph-paths';

/** A 24-grid line icon in the current text colour. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      // Dots and the tick read as hairlines at the common weight.
      strokeWidth={name === 'more' ? 4 : name === 'check' ? 3.5 : 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** A filled emblem (medals, quests) in the current text colour. An unknown name draws nothing. */
export function Glyph({ name, size = 24 }: { name: string; size?: number }) {
  if (!Object.hasOwn(GLYPHS, name)) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className="shrink-0" aria-hidden>
      <path fill="currentColor" d={GLYPHS[name]} />
    </svg>
  );
}
