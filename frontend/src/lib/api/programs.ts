/**
 * Ready-made plans, and getting your own copy of one.
 *
 * Why two ways to add: the server can claim its own package once. Its second
 * copy, and every program it does not have yet, are made with the ordinary
 * folder and routine calls, so they are just as real.
 */
import { routinesApi } from './routines';
import { PACKAGE_REPS, PACKAGE_SETS, SAMPLE_PROGRAMS } from '../sample/programs';
import { allLifts } from '../workout/lifts';

export type ProgramLift = { name: string; exerciseId: string | null; sets: number; reps: string };
export type ProgramDay = { name: string; focus: string; lifts: ProgramLift[] };
export type Program = {
  id: string; name: string; tagline: string; about: string; level: string;
  weeks: number | null; daysAWeek: number; minutes: number; price: number;
  owned: boolean; picture: string | null; days: ProgramDay[];
};

type Package = {
  id: string; name: string; tagline: string; description: string; price: number; level: string; owned: boolean;
  days: { name: string; focus: string; exercises: string[] }[];
};
type Library = {
  folders: { id: number; name: string; isDefault: boolean; packageId: string | null }[];
};

const library = async () => (await routinesApi.routines()).data as Library;

export const programsApi = {
  async all(): Promise<{ data: Program[] }> {
    const [packages, mine, lifts] = await Promise.all([routinesApi.routinePackages(), library(), allLifts()]);
    const ids = new Map(Object.values(lifts).map((l) => [l.name.toLowerCase(), l.id]));
    const idOf = (name: string) => ids.get(name.toLowerCase()) ?? null;
    const owned = new Set(mine.folders.map((f) => f.name));

    const real: Program[] = (packages.data.packages as Package[]).map((p) => ({
      id: p.id, name: p.name, tagline: p.tagline, about: p.description, level: p.level,
      weeks: null, daysAWeek: p.days.length, price: p.price, owned: p.owned, picture: '/programs/plates.webp',
      // Three minutes a set: five lifts of three sets come to 45.
      minutes: Math.round(p.days.reduce((n, d) => n + d.exercises.length, 0) / Math.max(1, p.days.length)) * PACKAGE_SETS * 3,
      days: p.days.map((d) => ({
        name: d.name,
        focus: d.focus,
        lifts: d.exercises.map((name) => ({ name, exerciseId: idOf(name), sets: PACKAGE_SETS, reps: PACKAGE_REPS })),
      })),
    }));
    // SAMPLE: new programs in routine-packages.ts
    const made: Program[] = SAMPLE_PROGRAMS.map((p) => ({
      ...p, daysAWeek: p.days.length, price: 0, owned: owned.has(p.name),
      days: p.days.map((d) => ({
        ...d,
        lifts: d.lifts.map(([name, sets, reps]) => ({ name, exerciseId: idOf(name), sets, reps: String(reps) })),
      })),
    }));
    return { data: [...real, ...made] };
  },

  /**
   * Your own copy, in a folder. `missing` names the days that could not be
   * saved. Rejects when nothing was made.
   */
  async add(program: Program): Promise<{ data: { folderId: number; name: string; missing: string[] } }> {
    const before = await library();

    if (program.id.startsWith('pkg.') && !program.owned) {
      const { data } = await routinesApi.claimPackage(program.id);
      const folder = (data as Library).folders.find((f) => f.packageId === program.id);
      return { data: { folderId: folder!.id, name: folder!.name, missing: [] } };
    }

    const taken = new Set(before.folders.map((f) => f.name));
    let name = program.name;
    for (let n = 2; taken.has(name); n++) name = `${program.name} ${n}`;

    const after = (await routinesApi.createFolder(name)).data as Library;
    const folder = after.folders.filter((f) => f.name === name).sort((a, b) => b.id - a.id)[0];
    const missing: string[] = [];
    for (const day of program.days) {
      const body = {
        folderId: folder.id,
        name: day.name,
        exercises: day.lifts.filter((l) => l.exerciseId).map((l) => ({
          exerciseId: l.exerciseId,
          name: l.name,
          notes: null,
          // A range such as "5 to 8" starts in its middle, as the server's claim does.
          sets: Array.from({ length: l.sets }, () => {
            const [low, high = low] = l.reps.split(' to ').map(Number);
            return { weightKg: null, reps: Math.round((low + high) / 2) };
          }),
        })),
      };
      try {
        await routinesApi.saveRoutine(body).catch(() => routinesApi.saveRoutine(body));
      } catch {
        missing.push(day.name);
      }
    }
    if (missing.length === program.days.length) {
      await routinesApi.deleteFolder(folder.id).catch(() => {});
      throw new Error('No day could be saved');
    }
    // Someone with no default program gets this one.
    if (!before.folders.some((f) => f.isDefault)) await routinesApi.setDefaultFolder(folder.id).catch(() => {});
    return { data: { folderId: folder.id, name, missing } };
  },
};
