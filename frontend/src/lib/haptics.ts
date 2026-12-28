/**
 * Haptics: a small vocabulary of *feels*, not a buzz.
 *
 * Ported from the reference app's `Haptics.kt`. There, each feel is built from
 * the vibrator's composition primitives (click, tick, quick-rise, quick-fall),
 * which is what makes a haptic feel rich rather than buzzy. The web has
 * `navigator.vibrate` and a duration, so our feels differ in *length and
 * rhythm* only — see `docs/design/PORTING.md` deviation 3.
 *
 * Two things follow from that, and both are rules:
 *   - mobile Safari implements no Vibration API at all, so on iPhone every call
 *     here is a no-op. A vibration is never the only feedback for anything.
 *   - a feel confirms a state change. Never play one per frame of a drag, and
 *     never when the screen does not visibly change.
 */

export type Feel =
  /** A button press. The glass buttons already play it. */
  | 'tap'
  /** A long press, or the start of a drag. */
  | 'press'
  /** A detent: a keypad digit, a picker notch, snapping to a guide. */
  | 'tick'
  | 'toggleOn'
  | 'toggleOff'
  /** Something added, or removed. */
  | 'rise'
  | 'fall'
  /** A session completed. An action refused. */
  | 'confirm'
  | 'reject';

/**
 * Milliseconds, or an on/off pattern. Kept short: anything over ~30ms on a
 * phone motor reads as a notification rather than as touch feedback.
 */
const PATTERN: Record<Feel, number | number[]> = {
  tap: 10,
  press: 22,
  tick: 6,
  toggleOn: [0, 8, 24, 14],
  toggleOff: [0, 14, 24, 8],
  rise: [0, 6, 18, 16],
  fall: [0, 16, 18, 6],
  confirm: [0, 12, 40, 26],
  reject: [0, 26, 30, 26, 30, 26],
};

const STORAGE_KEY = 'reprush.haptics';

const state = { enabled: true, last: 0 };

export const hapticsEnabled = () => state.enabled;

/** Read the user's choice. Called once by `<GlassBoot/>`; safe to call again. */
export function loadHaptics() {
  if (typeof window === 'undefined') return;
  try {
    state.enabled = window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    /* private mode — haptics stay on, they just won't persist */
  }
}

export function setHapticsEnabled(on: boolean) {
  state.enabled = on;
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* ignored, as above */
  }
}

/**
 * Play a feel. Silently does nothing where there is no vibrator, where the user
 * turned haptics off, or within 35ms of the last feel — a double-fire (a press
 * that also ticks) would otherwise arrive as one longer buzz, which is a third
 * feel nobody designed.
 */
export function playFeel(feel: Feel) {
  if (!state.enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  const now = Date.now();
  // `confirm` and `reject` are allowed to interrupt: they are the answer to
  // something the user just did, and arriving late is worse than overlapping.
  if (now - state.last < 35 && feel !== 'confirm' && feel !== 'reject') return;
  state.last = now;
  try {
    navigator.vibrate(PATTERN[feel]);
  } catch {
    /* some browsers throw when the document is not focused */
  }
}

/**
 * A run of light ticks rising in strength, one per item: a fan of things
 * spilling out (a menu unfolding, a set of chips landing).
 */
export function playCascade(count: number, gapMs = 28) {
  if (!state.enabled || count <= 0 || typeof navigator === 'undefined' || !navigator.vibrate) return;
  const pattern: number[] = [];
  for (let i = 0; i < Math.min(count, 8); i += 1) pattern.push(4 + i, gapMs);
  try {
    navigator.vibrate(pattern);
  } catch {
    /* as above */
  }
}

/**
 * The hook form, for symmetry with the reference's `rememberFeel()`. It is a
 * plain function reference — there is no state to subscribe to, because the
 * enabled flag is read at play time.
 */
export const useFeel = () => playFeel;
