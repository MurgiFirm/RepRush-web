/**
 * Rank vocabulary — the display side of the ladder.
 *
 * The scoring engine (e1RM → percentile → tier) lives server-side in P3;
 * this file is only about naming, ordering and colouring what it returns,
 * so the client never invents ranks of its own.
 */
import type { Drop, NextTarget } from './api/ranks';

export const TIERS = [
  'unranked',
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'champion',
  'titan',
  'olympian',
] as const;

export type Tier = (typeof TIERS)[number];

/** Divisions ascend I → II → III, i.e. III is the *best* within a tier. */
export type Division = 1 | 2 | 3;

/** Olympian is the apex and has no divisions; it is always reported as I. */
export const divisionsIn = (tier: Tier) => (tier === 'olympian' ? 1 : 3);

export interface Rank {
  tier: Tier;
  division: Division;
  /** 0–100 within the current division. */
  lp: number;
  /** 0–100 population percentile the tier was derived from. Always sent by the API. */
  percentile: number;
}

export const TIER_LABEL: Record<Tier, string> = {
  unranked: 'Unranked',
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  champion: 'Champion',
  titan: 'Titan',
  olympian: 'Olympian',
};

/** Matches the --tier-* variables in globals.css. */
export const TIER_VAR: Record<Tier, string> = Object.fromEntries(
  TIERS.map((t) => [t, `hsl(var(--tier-${t}))`]),
) as Record<Tier, string>;

/** Light/dark pair used for the badge's metal gradient. */
export const TIER_GRADIENT: Record<Tier, [string, string]> = {
  unranked: ['#6b7280', '#3f4652'],
  bronze: ['#E09A63', '#93542A'],
  silver: ['#D8DFE6', '#8F9AA6'],
  gold: ['#FBD968', '#D19A16'],
  platinum: ['#7FEBD0', '#25A98A'],
  diamond: ['#B9BAFB', '#6E70E0'],
  champion: ['#F79BE0', '#C2379B'],
  titan: ['#F4756F', '#B31E1E'],
  olympian: ['#DFF6FF', '#4FB6E8'],
};

export const ROMAN: Record<Division, string> = { 1: 'I', 2: 'II', 3: 'III' };

/** "Gold II" — or just "Olympian" / "Unranked", which have no divisions. */
export function rankLabel(r: Rank | null | undefined): string {
  if (!r || r.tier === 'unranked') return TIER_LABEL.unranked;
  if (divisionsIn(r.tier) === 1) return TIER_LABEL[r.tier];
  return `${TIER_LABEL[r.tier]} ${ROMAN[r.division]}`;
}

/**
 * Strictly monotonic score for sorting and "is this a promotion?" comparisons.
 *
 * The spans must be *wider* than the value they contain, or the top of one band
 * collides with the bottom of the next: with a 100-wide division span, Gold I at
 * 100 LP and Platinum III at 0 LP both score 1200, and a real promotion compares
 * as "no change". Hence 101 per division and 303 per tier.
 */
const LP_MAX = 100;
const DIVISION_SPAN = LP_MAX + 1;
const TIER_SPAN = DIVISION_SPAN * 3;

export function rankValue(r: { tier: Tier; division: Division; lp: number } | null | undefined): number {
  if (!r) return 0;
  const t = TIERS.indexOf(r.tier);
  if (t <= 0) return 0; // unranked (and anything unrecognised) is the floor
  // Division I is the entry point of a tier, division III the top of it.
  return t * TIER_SPAN + (r.division - 1) * DIVISION_SPAN + Math.max(0, Math.min(LP_MAX, r.lp));
}

export const isPromotion = (from: Rank | null, to: Rank | null) => rankValue(to) > rankValue(from);

/** Tier crossed, not just LP gained — the moment worth a full-screen celebration. */
export const isTierUp = (from: Rank | null, to: Rank | null) =>
  TIERS.indexOf(to?.tier ?? 'unranked') > TIERS.indexOf(from?.tier ?? 'unranked');

// ── helpers for the Strength screens ───────────────────────────────

/** Percentile at which each tier begins. Mirrors `TIER_FLOOR` in `backend/src/ranks/standards.ts`. */
const TIER_FLOOR: Record<Tier, number> = {
  unranked: 0, bronze: 0, silver: 25, gold: 45, platinum: 65,
  diamond: 79, champion: 88, titan: 94, olympian: 98.5,
};

/** The next division up, at 0 LP and the percentile where it begins. Null at Olympian. */
export function nextRank(r: Rank): Rank | null {
  if (r.tier === 'olympian') return null;
  const stay = r.tier !== 'unranked' && r.division < 3;
  const tier = stay ? r.tier : TIERS[TIERS.indexOf(r.tier) + 1];
  const division = (stay ? r.division + 1 : 1) as Division;
  const above = TIERS[TIERS.indexOf(tier) + 1];
  const width = above ? TIER_FLOOR[above] - TIER_FLOOR[tier] : 0;
  return { tier, division, lp: 0, percentile: TIER_FLOOR[tier] + ((division - 1) * width) / 3 };
}

/** Estimated one-rep max. A single is its own weight; reps stop counting at 12. */
export const maxOf = (weightKg: number, reps: number): number =>
  reps <= 1 ? weightKg : weightKg * (1 + Math.min(reps, 12) / 30);

/** Null for unranked, which is how `RankPlate` knows to draw the "?". */
export const shownRank = (r: Rank | null | undefined): Rank | null => (r && r.tier !== 'unranked' ? r : null);

/** "Stronger than N%": whole, and never 0 or 100. */
export const strongerThan = (r: Rank): number => Math.max(1, Math.min(99, Math.round(r.percentile)));

/** "115 kg × 3", or "9 reps" for the body alone. Prints `loads[unit]` and never converts (case 101). */
export function targetWords(n: NextTarget, unit: 'kg' | 'lb'): string {
  const { weight, reps } = n.loads[unit];
  if (n.bodyweight && weight === 0) return `${reps} ${reps === 1 ? 'rep' : 'reps'}`;
  return `${weight} ${unit} × ${reps}`;
}

/** Why a rank fell, as a sentence. `weight` prints a stored kg in the person's unit. */
export function dropWords(d: Drop, weight: (kg: number) => string): string {
  if (d.reason === 'break') return `${d.days} days without training it. One good set brings it back.`;
  const heavier = d.toKg > d.fromKg;
  return `You're ${weight(Math.abs(d.toKg - d.fromKg))} ${heavier ? 'heavier' : 'lighter'}, so the same lifts count for a little ${heavier ? 'less' : 'more'}.`;
}

/** The kit's `Tone` for bars and rays. */
export const rankTone = (r: Rank | null): Tier | 'mute' => shownRank(r)?.tier ?? 'mute';

// ── self-check ────────────────────────────────────────────────────
export const __selfcheck = () => {
  const r = (tier: Tier, division: Division, lp = 0): Rank => ({ tier, division, lp, percentile: 0 });

  // Ordering within a tier: I < II < III
  if (!(rankValue(r('gold', 1)) < rankValue(r('gold', 2)))) throw new Error('I should rank below II');
  if (!(rankValue(r('gold', 2)) < rankValue(r('gold', 3)))) throw new Error('II should rank below III');
  // Top of one band must sit strictly below the bottom of the next — both at
  // the division boundary and at the tier boundary. This is the case that was
  // actually wrong: a full-LP promotion compared as "no change".
  if (!(rankValue(r('gold', 2, 100)) < rankValue(r('gold', 3, 0))))
    throw new Error('division boundary is not monotonic');
  if (!(rankValue(r('gold', 3, 100)) < rankValue(r('platinum', 1, 0))))
    throw new Error('tier boundary is not monotonic');
  if (!isPromotion(r('gold', 3, 100), r('platinum', 1, 0)))
    throw new Error('gold III full LP → platinum I must read as a promotion');
  // The apex is one band and must out-score every Titan.
  if (!(rankValue(r('titan', 3, 100)) < rankValue(r('olympian', 1, 0))))
    throw new Error('Olympian must sit above Titan III');
  // Unranked is the floor.
  if (rankValue(r('unranked', 1)) !== 0) throw new Error('unranked should score 0');

  if (!isTierUp(r('silver', 3, 99), r('gold', 1, 0))) throw new Error('silver III → gold I is a tier up');
  if (isTierUp(r('gold', 1), r('gold', 3))) throw new Error('same tier is not a tier up');
  if (!isPromotion(r('gold', 1), r('gold', 3))) throw new Error('gold I → III is a promotion');

  if (rankLabel(r('unranked', 1)) !== 'Unranked') throw new Error('unranked has no division');
  if (rankLabel(r('olympian', 1)) !== 'Olympian') throw new Error('the apex has no division');
  if (rankLabel(r('platinum', 2)) !== 'Platinum II') throw new Error('bad label');
  // Every tier needs a colour pair and a label, or a rank-up renders blank.
  for (const t of TIERS) {
    if (!TIER_GRADIENT[t] || !TIER_LABEL[t]) throw new Error(`${t} has no gradient or label`);
  }
  const up = (from: Rank) => rankLabel(nextRank(from));
  if (up(r('unranked', 1)) !== 'Bronze I') throw new Error('unranked climbs to Bronze I');
  if (up(r('gold', 1, 60)) !== 'Gold II' || nextRank(r('gold', 1, 60))?.lp !== 0) throw new Error('next division, at 0 LP');
  if (up(r('gold', 3)) !== 'Platinum I') throw new Error('gold III climbs to platinum I');
  if (up(r('titan', 3)) !== 'Olympian') throw new Error('titan III climbs to the top');
  if (nextRank(r('olympian', 1)) !== null) throw new Error('nothing above Olympian');
  if (maxOf(100, 1) !== 100 || maxOf(90, 10) !== 120 || maxOf(100, 20) !== maxOf(100, 12) || maxOf(0, 8) !== 0)
    throw new Error('bad max');
  if (shownRank(r('unranked', 1)) !== null || shownRank(null) !== null) throw new Error('unranked is not shown');
  if (strongerThan(r('unranked', 1)) !== 1 || strongerThan({ ...r('olympian', 1), percentile: 99.9 }) !== 99)
    throw new Error('stronger-than stays between 1 and 99');
  if (rankTone(null) !== 'mute' || rankTone(r('unranked', 1)) !== 'mute' || rankTone(r('gold', 1)) !== 'gold')
    throw new Error('bad tone');

  const target = (bodyweight: boolean, weight: number, reps: number): NextTarget => ({
    rank: r('gold', 1), percentile: 45, progress: 0, bodyweight, weightKg: weight || null, reps,
    loads: { kg: { weight, reps }, lb: { weight: weight ? 255 : 0, reps } },
  });
  if (targetWords(target(false, 115, 3), 'kg') !== '115 kg × 3') throw new Error('bad kg target');
  if (targetWords(target(false, 115, 3), 'lb') !== '255 lb × 3') throw new Error('lb is printed, not converted');
  if (targetWords(target(true, 0, 9), 'lb') !== '9 reps') throw new Error('body alone is reps');
  const kg = (n: number) => `${n} kg`;
  if (dropWords({ reason: 'bodyweight', from: r('gold', 2), fromKg: 80, toKg: 83 }, kg) !==
    "You're 3 kg heavier, so the same lifts count for a little less.") throw new Error('bad heavier words');
  if (dropWords({ reason: 'bodyweight', from: r('gold', 2), fromKg: 83, toKg: 80 }, kg) !==
    "You're 3 kg lighter, so the same lifts count for a little more.") throw new Error('bad lighter words');
  if (dropWords({ reason: 'break', from: r('gold', 2), days: 41 }, kg) !==
    '41 days without training it. One good set brings it back.') throw new Error('bad break words');
  return 'ranks ok';
};
