/**
 * Which face Home shows, and the lines on it that are worked out from numbers
 * (docs/v3/briefs/F-D2-home.md). Pure, so `tools/checks/home-face.mjs` can run it.
 */
import { MUSCLE_BY_ID, GROUP_LABEL, type MuscleGroup, type MuscleId } from '../../lib/muscles';

export type Face = 'resume' | 'first' | 'rest' | 'home';

/** First that fits. `running` is the workout on this phone, which wins over the server. */
export function faceOf(o: {
  running: boolean;
  todayState?: 'resume' | 'start';
  bestStreak?: number;
  status?: 'ready' | 'recovering' | 'rest';
}): Face {
  if (o.running || o.todayState === 'resume') return 'resume';
  // Nobody with a finished workout has a best streak of 0.
  if (o.bestStreak === 0) return 'first';
  return o.status === 'rest' ? 'rest' : 'home';
}

/** A workout's usual length to the nearest 5 minutes, or null with fewer than 3 to go by. */
export function usualMinutes(last: { workouts: number; durationMin: number }): number | null {
  if (last.workouts < 3 || !(last.durationMin > 0)) return null;
  return Math.max(5, Math.round(last.durationMin / last.workouts / 5) * 5);
}

/** "Quads, glutes, hamstrings." plus the joke on a legs day. */
export function focusLine(focus: { muscleId: string; label: string }[], subtitle: string): string {
  if (!focus.length) return subtitle;
  const names = focus.slice(0, 3).map((f) => f.label.toLowerCase()).join(', ');
  const groups = focus.map((f) => MUSCLE_BY_ID[f.muscleId as MuscleId]?.group);
  const joke = groups.includes('legs') && !groups.includes('arms') ? ' No, you can’t swap it for arms.' : '';
  return `${names[0].toUpperCase()}${names.slice(1)}.${joke}`;
}

/** Under this a muscle counts as fresh, and from `FIRE` up it is drawn red-orange. */
export const TIRED = 0.15;
export const FIRE = 0.5;

const PLURAL: MuscleGroup[] = ['legs', 'shoulders', 'arms'];
const FRESH_ORDER: MuscleGroup[] = ['legs', 'back', 'chest', 'shoulders', 'arms', 'core'];

/** "Legs are fresh. Chest needs one more day." */
export function recoveryLine(fatigue: Record<string, number>): string {
  const worst = new Map<MuscleGroup, number>();
  for (const [id, value] of Object.entries(fatigue)) {
    const group = MUSCLE_BY_ID[id as MuscleId]?.group;
    if (group) worst.set(group, Math.max(worst.get(group) ?? 0, value));
  }
  let tired: [MuscleGroup, number] | null = null;
  for (const [group, value] of Array.from(worst)) {
    if (value >= TIRED && (!tired || value > tired[1])) tired = [group, value];
  }
  if (!tired) return 'Everything’s fresh. Pick anything.';

  const fresh = FRESH_ORDER.filter((g) => (worst.get(g) ?? 0) < TIRED).slice(0, 2);
  const names = fresh.map((g, i) => (i ? GROUP_LABEL[g].toLowerCase() : GROUP_LABEL[g])).join(' and ');
  const verb = fresh.length > 1 || PLURAL.includes(fresh[0]) ? 'are' : 'is';
  const [group, value] = tired;
  const wait = value < 0.3 ? 'a few hours' : value < 0.7 ? 'one more day' : 'two more days';
  const needs = `${GROUP_LABEL[group]} ${PLURAL.includes(group) ? 'need' : 'needs'} ${wait}.`;
  return fresh.length ? `${names} ${verb} fresh. ${needs}` : needs;
}

/** The fortnight's volume against the one before. Within 2% is no change. */
export function trendOf(pct: number | null): { text: string; up: boolean } | null {
  if (pct === null || !Number.isFinite(pct)) return null;
  if (Math.abs(pct) <= 2) return { text: 'Same as before', up: false };
  return { text: `${pct > 0 ? 'Up' : 'Down'} ${Math.round(Math.abs(pct))}%`, up: pct > 0 };
}

export function __selfcheck(): string {
  const is = (got: unknown, want: unknown) => {
    if (got !== want) throw new Error(`home-face: ${JSON.stringify(got)} is not ${JSON.stringify(want)}`);
  };
  is(faceOf({ running: true, bestStreak: 0, status: 'rest' }), 'resume');
  is(faceOf({ running: false, todayState: 'resume' }), 'resume');
  is(faceOf({ running: false, todayState: 'start', bestStreak: 0, status: 'rest' }), 'first');
  is(faceOf({ running: false, todayState: 'start', bestStreak: 4, status: 'rest' }), 'rest');
  is(faceOf({ running: false, todayState: 'start', bestStreak: 4, status: 'recovering' }), 'home');
  is(usualMinutes({ workouts: 2, durationMin: 120 }), null);
  is(usualMinutes({ workouts: 14, durationMin: 760 }), 55);
  is(focusLine([], 'Full body'), 'Full body');
  is(focusLine([{ muscleId: 'mid_chest', label: 'Mid Chest' }, { muscleId: 'triceps', label: 'Triceps' }], ''), 'Mid chest, triceps.');
  is(focusLine([{ muscleId: 'quads', label: 'Quads' }], ''), 'Quads. No, you can’t swap it for arms.');
  is(recoveryLine({}), 'Everything’s fresh. Pick anything.');
  is(recoveryLine({ mid_chest: 0.5 }), 'Legs and back are fresh. Chest needs one more day.');
  is(recoveryLine({ quads: 0.8, mid_chest: 0.2, traps: 0.2, front_delt: 0.2, biceps: 0.2 }), 'Core is fresh. Legs need two more days.');
  is(trendOf(null), null);
  is(trendOf(-2)?.text, 'Same as before');
  is(trendOf(12.4)?.text, 'Up 12%');
  is(trendOf(-8)?.text, 'Down 8%');
  return 'home-face ok';
}
