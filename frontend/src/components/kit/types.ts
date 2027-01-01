/**
 * Types shared across the kit, named by docs/v3/contracts/kit.md.
 *
 * Load-bearing: these names are a contract other squads already build against.
 */
import type { Tier } from '@/lib/ranks';

export type Tone = 'rush' | 'done' | 'fire' | 'mute' | 'ink' | Tier;

export type IconName =
  | 'dumbbell' | 'home' | 'plate' | 'friends' | 'user' | 'bell' | 'help' | 'gear' | 'back' | 'next'
  | 'down' | 'close' | 'more' | 'plus' | 'minus' | 'check' | 'timer' | 'share' | 'search' | 'filter'
  | 'edit' | 'trophy' | 'chart' | 'cal' | 'heart' | 'lock' | 'swap' | 'msg' | 'copy' | 'play'
  | 'camera' | 'globe' | 'wifi' | 'bag' | 'list' | 'scale' | 'folder' | 'eye';

export type Pose =
  | 'idle' | 'wave' | 'point' | 'clipboard' | 'flex' | 'cheer' | 'trophy' | 'fire' | 'run' | 'drink'
  | 'sleep' | 'sad' | 'face-smirk' | 'face-laugh' | 'face-shock' | 'face-grit' | 'face-wink'
  | 'face-sleepy' | 'lift-1' | 'lift-2' | 'lift-3' | 'lift-4' | 'lift-5' | 'lift-6';

/** New values of `users.avatarId`; old ones are mapped by `Avatar`. */
export type Lifter = 'dev' | 'nia' | 'leo' | 'mara' | 'omar' | 'yuki';

export type Person = {
  name: string;
  avatarId?: string | null;
  profileImage?: string | null;
  /** CSS paint of the equipped border cosmetic. */
  border?: string | null;
};

/** One of the two. `href` goes through `useGo`. */
export type Press = { onPress?: () => void | Promise<unknown>; href?: string };
