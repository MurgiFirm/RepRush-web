'use client';
/**
 * A medal: a seven-sided coin with a ribbon and a filled emblem.
 *
 * Load-bearing: the outline is `medal` in docs/brand-anime/round-3/build/screens-a.js.
 */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { GLYPHS } from '../base/glyph-paths';
import { FLAME } from '../base/icon-paths';
import { pop } from '../base/motion';
import { firstSight } from './anim';
import { TIER_HEX } from './tiers';

const COINS = {
  bronze: TIER_HEX.bronze,
  silver: TIER_HEX.silver,
  gold: TIER_HEX.gold,
  platinum: TIER_HEX.platinum,
  mythic: '#8B8CF7',
  fire: '#FF8A1F',
};
const INK = '#17151C';

export function Medal({
  glyph, color = 'gold', size = 76, off, label,
}: {
  glyph: 'bolt' | 'flame' | 'weight' | 'star' | 'trophy' | 'biceps' | 'crown' | 'target' | 'heart' | 'mountain';
  color?: keyof typeof COINS;
  size?: number;
  /** Not earned: grey. */
  off?: boolean;
  label: string;
}) {
  const [first] = useState(() => firstSight(`medal:${label}:${size}`));
  return (
    <motion.span
      role="img"
      aria-label={off ? `${label}, not earned yet` : label}
      className="inline-flex shrink-0"
      {...(first ? pop() : {})}
    >
      <svg width={size} height={Math.round(size * 1.12)} viewBox="0 0 100 112" aria-hidden>
        <path d="M30 60L22 108L50 94L78 108L70 60Z" fill={off ? '#383342' : '#FF3B5C'} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <path d="M50 4L83 20L91 55L68 84H32L9 55L17 20Z" fill={off ? '#4A4555' : COINS[color]} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M50 14L75 26L81 53L63 75H37L19 53L25 26Z" fill={INK} opacity={0.16} />
        {/* The streak's flame is the kit's own drawing, not the emblem set's. */}
        {glyph === 'flame' ? (
          <path fill={INK} transform="translate(27 22) scale(1.92)" d={FLAME} />
        ) : (
          <path fill={INK} transform="translate(29 24) scale(.082)" d={GLYPHS[glyph]} />
        )}
      </svg>
    </motion.span>
  );
}
