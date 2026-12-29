/**
 * What the Profile tab's cards say, worked out from the server's numbers.
 *
 * Why it is apart from the screen: the week row and the medal picks are the two
 * things that can be quietly wrong, and `tools/checks/profile.mjs` runs this file.
 * Nothing here may import at run time.
 */
import type { MuscleId } from './muscles';
import type { MedalFamily } from './api/rewards';

const DAY = 86_400_000;

/**
 * This calendar week out of the days that have a workout. `today` is the server's
 * day, so the row and the streak agree; it comes back as an index into `days`.
 */
export function weekOf(today: string, trained: readonly string[], first: 'monday' | 'sunday') {
  const now = Date.parse(`${today}T00:00:00Z`);
  const index = (new Date(now).getUTCDay() - (first === 'sunday' ? 0 : 1) + 7) % 7;
  const done = new Set(trained);
  const days = Array.from({ length: 7 }, (_, i) =>
    done.has(new Date(now + (i - index) * DAY).toISOString().slice(0, 10)) ? ('done' as const) : ('none' as const),
  );
  return { days, today: index };
}

/** Each muscle's share of the week's busiest one, as the three shades of the body map. */
export function bodyFills(last7: Partial<Record<MuscleId, number>>) {
  const fills: Partial<Record<MuscleId, 'main' | 'helper' | 'light'>> = {};
  for (const [muscle, share] of Object.entries(last7) as [MuscleId, number][])
    if (share > 0) fills[muscle] = share >= 0.66 ? 'main' : share >= 0.33 ? 'helper' : 'light';
  return fills;
}

export function streakSay(n: number) {
  const count = `${n.toLocaleString('en-US')} ${n === 1 ? 'day' : 'days'}`;
  if (n <= 0) return { pose: 'face-sleepy' as const, line: 'Zero days. Everyone starts there.' };
  if (n < 7) return { pose: 'face-smirk' as const, line: `${count}. Don’t get weird about it now.` };
  return { pose: 'face-laugh' as const, line: `${count}. Who even are you.` };
}

const GLYPHS = { workouts: 'biceps', volume: 'weight', level: 'star', streak: 'flame', quests: 'target' } as const;
const COINS = ['bronze', 'silver', 'gold', 'platinum', 'mythic', 'fire'] as const;

/** How one medal is drawn and named. `step` counts from 0. */
export function medalLook(family: MedalFamily, step: number) {
  const material = family.materials[step] as (typeof COINS)[number];
  return {
    id: `${family.id}:${step}`,
    glyph: GLYPHS[family.id] ?? ('trophy' as const),
    color: COINS.includes(material) ? material : ('gold' as const),
    label: `${family.label}, ${(family.tiers[step] ?? 0).toLocaleString('en-US')} ${family.unit}`.trim(),
  };
}

/** The medals the person chose to show, or their three highest. */
export function shownMedals(families: MedalFamily[], equipped: string[]) {
  const picked = equipped.flatMap((id) => {
    const [family, step] = id.split(':');
    const found = families.find((f) => f.id === family);
    return found && Number(step) < found.earned ? [medalLook(found, Number(step))] : [];
  });
  if (picked.length) return picked.slice(0, 3);
  return families
    .filter((f) => f.earned > 0)
    .sort((a, b) => b.earned - a.earned)
    .slice(0, 3)
    .map((f) => medalLook(f, f.earned - 1));
}

export function claimable(quests: Record<'daily' | 'weekly' | 'referral', { done: boolean; claimed: boolean }[]>): number {
  return [...quests.daily, ...quests.weekly, ...quests.referral].filter((q) => q.done && !q.claimed).length;
}

export function __selfcheck(): string {
  const is = (got: unknown, want: unknown, what: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`profile: ${what}: ${JSON.stringify(got)}`);
  };
  // 2026-12-27 is a Sunday.
  is(weekOf('2026-12-27', ['2026-12-21', '2026-12-27', '2026-12-20'], 'monday'),
    { days: ['done', 'none', 'none', 'none', 'none', 'none', 'done'], today: 6 }, 'monday week on a Sunday');
  is(weekOf('2026-12-27', ['2026-12-20', '2026-12-27'], 'sunday'),
    { days: ['done', 'none', 'none', 'none', 'none', 'none', 'none'], today: 0 }, 'sunday week on a Sunday');
  is(weekOf('2027-01-01', ['2026-12-28'], 'monday').days[0], 'done', 'a week across the new year');
  is(bodyFills({ quads: 1, glutes: 0.5, lats: 0.1, biceps: 0 } as never),
    { quads: 'main', glutes: 'helper', lats: 'light' }, 'shades');
  is(streakSay(1).line, '1 day. Don’t get weird about it now.', 'one day');
  is(streakSay(1000).line, '1,000 days. Who even are you.', 'a long streak');
  const family = (id: string, earned: number) =>
    ({ id, label: id, unit: '', tiers: [1, 2, 3], materials: ['bronze', 'silver', 'gold'], earned }) as never;
  const all = [family('workouts', 1), family('volume', 3), family('level', 0), family('streak', 2), family('quests', 1)];
  is(shownMedals(all, []).map((m) => m.id), ['volume:2', 'streak:1', 'workouts:0'], 'best three');
  is(shownMedals(all, ['quests:0', 'level:0']).map((m) => m.id), ['quests:0'], 'only earned picks');
  is(claimable({ daily: [{ done: true, claimed: false }], weekly: [{ done: true, claimed: true }], referral: [{ done: false, claimed: false }] }), 1, 'claimable');
  return 'profile cards ok';
}
