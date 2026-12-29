'use client';
/**
 * Ranks as the design draws them: every rank is a weight plate.
 *
 * Why the outline changes by tier (ring, lugs, octagon, hexagon, crown, spikes)
 * and bars count the division: a rank must never be told by colour alone.
 *
 * Load-bearing: the geometry is `plate` in docs/brand-anime/round-3/build/kit.js,
 * number for number. Change it there first.
 */
import { memo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ROMAN, TIER_LABEL, rankLabel, rankTone, shownRank, type Division, type Rank, type Tier } from '@/lib/ranks';
import { cn } from '@/lib/utils';
import { pop } from '../base/motion';
import type { Press } from '../types';
import { Count, PopOn, Track, firstSight } from './anim';
import { num } from './format';
import { Tap } from './tap';
import { TIER_HEX, toneColor } from './tiers';

const INK = '#17151C';
const PAPER = '#F7F3EA';
const OFF = { body: '#4A4555', ring: '#383342', face: '#8D8698' };

/** A regular polygon around the plate's centre, or a star when `r2` is given. */
function poly(n: number, r: number, r2?: number, from = -90): string {
  const count = n * (r2 ? 2 : 1);
  const points = Array.from({ length: count }, (_, i) => {
    const radius = r2 && i % 2 ? r2 : r;
    const a = ((from + (i * 360) / count) * Math.PI) / 180;
    return `${(50 + radius * Math.cos(a)).toFixed(1)} ${(52 + radius * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

const shade = (hex: string, k: number) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

/** Outlines that are not a plain circle. */
const BODY: Partial<Record<Tier, string>> = {
  platinum: poly(8, 45, 0, -67.5),
  diamond: poly(6, 47),
  champion: poly(12, 47, 41),
  titan: poly(10, 49, 38),
  olympian: poly(16, 49, 40),
};
const LUGS: Partial<Record<Tier, number[]>> = { silver: [0, 180], gold: [0, 90, 180, 270] };

function Drawing({ tier, division, size, ghost }: { tier: Tier | null; division: Division; size: number; ghost?: boolean }) {
  const off = ghost || !tier;
  const t: Tier = tier ?? 'bronze';
  const body = off ? OFF.body : TIER_HEX[t];
  const edge = { fill: body, stroke: INK };
  return (
    <svg width={size} height={size} viewBox="0 0 100 104" className="shrink-0" aria-hidden>
      {(LUGS[t] ?? []).map((a) => (
        <rect key={a} x={42} y={3} width={16} height={12} rx={3} {...edge} strokeWidth={4} transform={`rotate(${a} 50 52)`} />
      ))}
      {BODY[t] ? (
        <path d={BODY[t]} {...edge} strokeWidth={5} strokeLinejoin="round" />
      ) : (
        <circle cx={50} cy={52} r={42} {...edge} strokeWidth={5} />
      )}
      <circle cx={50} cy={52} r={31} fill={off ? OFF.ring : shade(body, 0.72)} />
      <circle cx={50} cy={52} r={21} fill={off ? OFF.face : PAPER} stroke={INK} strokeWidth={4} />
      {!tier ? (
        <path d="M43 45a7 7 0 1 1 9 7c-2 1-2 3-2 5M50 64v.1" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      ) : tier === 'olympian' ? (
        <path d={poly(5, 15, 7)} fill={INK} />
      ) : (
        Array.from({ length: division }, (_, i) => (
          <rect key={i} x={50 - (division * 9 - 4) / 2 + i * 9} y={41} width={5} height={22} rx={1.5} fill={INK} />
        ))
      )}
      {tier === 'champion' && (
        <path d="M33 16L30 1l11 7 9-8 9 8 11-7-3 15z" fill={off ? OFF.body : TIER_HEX.gold} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      )}
    </svg>
  );
}

type PlateProps = { rank: { tier: Tier; division: Division } | null; size?: number; ghost?: boolean };

/**
 * One rank's plate, 24 to 230 px. `null` (or unranked) is the grey "?" plate;
 * `ghost` keeps the tier's shape in grey, for a rank not reached yet.
 * Pops with a small turn the first time it is seen, and when the rank changes.
 */
export const RankPlate = memo(
  function RankPlate({ rank, size = 48, ghost }: PlateProps) {
    const shown = rank && rank.tier !== 'unranked' ? rank : null;
    const key = shown ? `${shown.tier}-${shown.division}` : 'none';
    const [first] = useState(() => firstSight(`plate:${key}:${size}`));
    const born = useRef(key);
    const spring = pop();

    const label = !shown
      ? 'Not ranked yet'
      : shown.tier === 'olympian'
        ? TIER_LABEL.olympian
        : `${TIER_LABEL[shown.tier]} ${ROMAN[shown.division]}`;

    return (
      <motion.span
        key={key}
        role="img"
        aria-label={shown && ghost ? `${label}, not reached yet` : label}
        className="inline-flex shrink-0"
        {...(first || key !== born.current
          ? { ...spring, initial: { ...spring.initial, rotate: -18 }, animate: { ...spring.animate, rotate: 0 } }
          : {})}
      >
        <Drawing tier={shown?.tier ?? null} division={shown?.division ?? 1} size={size} ghost={ghost} />
      </motion.span>
    );
  },
  // A list holds 50: compare what is drawn, not the object's identity.
  (a, b) => a.rank?.tier === b.rank?.tier && a.rank?.division === b.rank?.division && a.size === b.size && a.ghost === b.ghost,
);

/** A lift with its plate and LP bar. `gain` shows "+66 LP" in green; `note` replaces the rank under the bar. */
export function LiftRow({ name, rank, note, gain, onPress, href }: Press & { name: string; rank: Rank | null; note?: string; gain?: number }) {
  const shown = shownRank(rank);
  const lp = shown && Number.isFinite(shown.lp) ? Math.min(100, Math.max(0, Math.round(shown.lp))) : 0;
  const gained = gain !== undefined && Number.isFinite(gain) ? gain : null;
  const value = !shown ? 'Unranked' : gained === null ? `${lp} LP` : `${gained < 0 ? '' : '+'}${num(gained)} LP`;
  const under = note ?? (shown ? rankLabel(shown) : null);

  return (
    <Tap onPress={onPress} href={href} className="flex flex-wrap items-center gap-3">
      <RankPlate rank={shown} size={50} />
      <span className="kg-own flex min-w-0 flex-[1_1_7rem] flex-col gap-1.5">
        {/* Wraps at large text, so the name keeps a line of its own. */}
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <bdi className="line-clamp-2 min-w-0 flex-[1_1_6rem] text-left font-black [overflow-wrap:anywhere]">{name}</bdi>
          <span className={cn('t-d4 kg-lp ml-auto whitespace-nowrap tabular-nums', shown && gained !== null && gained > 0 ? 'text-done-text' : 'text-mute')}>
            <Count text={value} />
          </span>
        </span>
        <span aria-hidden>
          <Track id={`lift:${name}`} value={lp} color={toneColor(rankTone(rank))} height={10} />
        </span>
        {under && <span className="t-s text-mute">{under}</span>}
      </span>
    </Tap>
  );
}

/** "Do this for Gold III, 115 × 3". `progress` is 0 to 100; the plate pops once as it gets there. */
export function RankToBeat({ rank, label, target, progress }: { rank: Rank | null; label: string; target: string; progress: number }) {
  const v = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;
  const passed = v >= 100;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-icon bg-raise px-3 py-2.5">
      <PopOn k={passed ? 'passed' : 'not'} on={passed} className="inline-flex shrink-0">
        <RankPlate rank={shownRank(rank)} size={46} />
      </PopOn>
      <div className="flex min-w-0 flex-[1_1_7rem] flex-col gap-1.5">
        <div className="t-s flex flex-wrap justify-between gap-x-2 font-bold [overflow-wrap:anywhere]">
          <span>{label}</span>
          <span className="ml-auto font-black">{target}</span>
        </div>
        <div role="progressbar" aria-label={`${label}: ${target}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
          <Track id={`beat:${label}`} value={v} color={toneColor(rankTone(rank))} height={10} />
        </div>
      </div>
    </div>
  );
}
