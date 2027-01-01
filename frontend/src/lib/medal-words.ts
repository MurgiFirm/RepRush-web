/**
 * Our words for the 25 medals. The server's labels ("Total Volume") name a family, not a medal.
 *
 * The numbers are never written here: they are the server's `tiers`, passed in. Weights are
 * formatted by the caller's `useFormat().volume`, so this file knows no unit conversion.
 */
export type MedalFamilyId = 'workouts' | 'volume' | 'level' | 'streak' | 'quests';

const FAMILIES: Record<MedalFamilyId, { glyph: string; names: string[]; say: (n: number, volume: (kg: number) => string) => string }> = {
  workouts: {
    glyph: 'bolt', names: ['First Rep', 'Regular', 'Fifty Deep', 'Part of the Furniture', 'Year of Iron'],
    say: (n) => `Finish ${n} ${n === 1 ? 'workout' : 'workouts'}.`,
  },
  volume: {
    glyph: 'weight', names: ['Warm Engine', 'Heavy Metal', 'Half a Million', 'Seven Figures', 'Mountain Mover'],
    say: (n, volume) => `Lift ${volume(n)} in total.`,
  },
  level: {
    glyph: 'star', names: ['Off the Bench', 'Getting Serious', 'Double Digits', 'Quarter Century', 'Half Century'],
    say: (n) => `Reach level ${n}.`,
  },
  streak: {
    glyph: 'flame', names: ['Three in a Row', 'Full Week', 'Whole Month', 'Hundred Club', 'All Year'],
    say: (n) => `Keep a ${n}-day streak.`,
  },
  quests: {
    glyph: 'trophy', names: ['Homework Done', 'Teacher’s Pet', 'Overachiever', 'Quest Hoarder', 'Nothing Left to Do'],
    say: (n) => `Claim ${n} ${n === 1 ? 'quest' : 'quests'}.`,
  },
};

/** Two names are kilos; in pounds they have to say so. */
const IN_POUNDS: Record<string, string> = { 'Half a Million': 'Half a Million Kilos', 'Seven Figures': 'A Million Kilos' };

/**
 * `step` is the medal's place in its family, 0 to 4; `tier` is the server's `tiers[step]`.
 * `null` for a family or step this build has no words for.
 */
export function medalWords(
  family: string,
  step: number,
  tier: number,
  f: { unit: 'kg' | 'lb'; volume: (kg: number) => string },
): { name: string; sentence: string; glyph: string } | null {
  const fam = FAMILIES[family as MedalFamilyId];
  const name = fam?.names[step];
  if (!name) return null;
  return { name: f.unit === 'lb' ? IN_POUNDS[name] ?? name : name, sentence: fam.say(tier, f.volume), glyph: fam.glyph };
}

export function __selfcheck(): string {
  const kg = { unit: 'kg' as const, volume: (n: number) => `${n / 1000} t` };
  const lb = { ...kg, unit: 'lb' as const };
  const names = new Set<string>();
  for (const family of Object.keys(FAMILIES)) {
    for (let step = 0; step < 5; step++) names.add(medalWords(family, step, 1, kg)!.name);
    if (medalWords(family, 5, 1, kg)) throw new Error(`medal-words: ${family} has a sixth medal`);
  }
  if (names.size !== 25) throw new Error(`medal-words: ${names.size} names, wanted 25`);
  if (medalWords('volume', 1, 100_000, kg)!.sentence !== 'Lift 100 t in total.') throw new Error('medal-words: volume sentence');
  if (medalWords('volume', 2, 1, lb)!.name !== 'Half a Million Kilos') throw new Error('medal-words: pounds name');
  if (medalWords('volume', 3, 1, lb)!.name !== 'A Million Kilos') throw new Error('medal-words: pounds name');
  if (medalWords('workouts', 0, 1, kg)!.sentence !== 'Finish 1 workout.') throw new Error('medal-words: one workout');
  if (medalWords('nope', 0, 1, kg)) throw new Error('medal-words: unknown family');
  return 'medal-words ok';
}
