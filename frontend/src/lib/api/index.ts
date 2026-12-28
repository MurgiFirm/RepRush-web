/**
 * `@/lib/api`: re-exports only. One file per feature, so squads do not collide;
 * a new endpoint goes in its feature file, never here.
 */
export { default, idem } from './client';
export * from './auth';
export * from './users';
export * from './workouts';
export * from './body-weight';
export * from './goals';
export * from './supplements';
export * from './exercises';
export * from './home';
export * from './ranks';
export * from './profile';
export * from './routines';
export * from './gamification';
export * from './social';
export * from './push';
export * from './admin';
export * from './feedback';
