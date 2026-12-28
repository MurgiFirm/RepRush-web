/**
 * Supplement schedules and the creatine reminder time, which the server cannot
 * store yet. In memory, gone on reload. `lib/api/supplements.ts` is the only reader.
 */
import type { Schedule } from '../api/supplements';
import { perAccount } from './per-account';

// Keyed by supplement id, which already belongs to one person.
const schedules = new Map<number, Schedule>();

/** `daily` with no reminder until changed. */
export const scheduleOf = (id: number): Schedule => ({ ...(schedules.get(id) ?? { when: 'daily', remindAt: null }) });
export const saveSchedule = (id: number, s: Schedule): void => void schedules.set(id, { ...s });

/** The signed-in login's creatine reminder. */
export const creatine = perAccount((): { remindAt: string | null } => ({ remindAt: null }));
