/**
 * Tier colours, and the paint behind a `Tone`, for SVG and inline styles.
 *
 * Why it exists: an SVG fill cannot be a Tailwind class, and the plate, the
 * progress bar and the rays must agree on what "gold" is.
 * Load-bearing: no runtime imports; tools/checks/kit-look.mjs runs this file alone.
 */
import type { Tier } from '@/lib/ranks';
import type { Tone } from '../types';

/** The same in every theme: they mean a rank and nothing else. `unranked` is the design's grey. */
export const TIER_HEX: Record<Tier, string> = {
  unranked: '#8D8698',
  bronze: '#C8794A',
  silver: '#B8C2CC',
  gold: '#F2C438',
  platinum: '#3FD6B0',
  diamond: '#8B8CF7',
  champion: '#EE5CC4',
  titan: '#E33B3B',
  olympian: '#96E3FA',
};

/** Any CSS colour slot. The four theme tones follow the skin; tiers never do. */
export function toneColor(tone: Tone): string {
  return tone === 'rush' || tone === 'done' || tone === 'fire' || tone === 'mute' || tone === 'ink'
    ? `rgb(var(--k-${tone}))`
    : TIER_HEX[tone];
}
