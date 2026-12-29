'use client';
/**
 * Haptics and sound (P13).
 *
 * Three settings shipped in P10 — Haptics, Audio & SFX and Rest alert — stored
 * fine and were read by nothing, so all three were toggles that did nothing.
 * This is the one place that reads them, and the one place that buzzes or makes
 * a noise.
 *
 * Preferences come out of the profile blob `/auth/me` already returns and
 * `auth-context` already caches, so honouring them costs no request and works
 * offline. `cachePref` keeps that copy in step when the settings screen writes,
 * otherwise a toggle would only take effect on the next session.
 */

import { account, readMine, writeMine } from './account';
import { ON_SERVER, prefsOf, type Prefs } from './prefs-shape';

export type { Prefs } from './prefs-shape';

const USER_CACHE_KEY = 'reprush_user_v1';
/** Settings the server can't store yet, kept for this account on this phone. */
const PHONE_KEY = 'reprush_prefs_phone_v1';

/**
 * Worked out once and kept: the cached person can hold a large photo, and this
 * is asked for on every row. The same object comes back while nothing changed.
 */
let memo: { who: string | null; prefs: Prefs } | null = null;
/** Changes on their way to the server, so an older answer can't flip them back. */
const held = new Map<keyof Prefs, unknown>();
const forget = () => { memo = null; };
if (typeof window !== 'undefined') {
  window.addEventListener('reprush:prefs', forget);
  window.addEventListener('storage', forget);
}

export function getPrefs(): Prefs {
  const who = account();
  if (!memo || memo.who !== who) {
    const prefs = prefsOf(readMine(USER_CACHE_KEY, null), readMine(PHONE_KEY, {}));
    memo = { who, prefs: { ...prefs, ...Object.fromEntries(held) } as Prefs };
  }
  return memo.prefs;
}

const changed = () => {
  forget();
  window.dispatchEvent(new Event('reprush:prefs'));
};
export function hold<K extends keyof Prefs>(name: K, value: Prefs[K]) { held.set(name, value); changed(); }
export function release(name: keyof Prefs) { held.delete(name); changed(); }

/** Store a setting on the phone, so it applies now and after a reload. */
export function cachePref<K extends keyof Prefs>(name: K, value: Prefs[K]) {
  if (ON_SERVER.includes(name) || name === 'notifyWorkout') {
    const user = readMine<{ preferences?: any } | null>(USER_CACHE_KEY, null);
    if (!user) return;
    let prefs = user.preferences ?? {};
    try {
      if (typeof prefs === 'string') prefs = JSON.parse(prefs);
    } catch {
      prefs = {}; // a broken blob is replaced, not kept
    }
    writeMine(USER_CACHE_KEY, name === 'notifyWorkout'
      ? { ...user, remindWorkouts: value }
      : { ...user, preferences: JSON.stringify({ ...prefs, [name]: value }) });
  } else {
    writeMine(PHONE_KEY, { ...readMine<Record<string, unknown>>(PHONE_KEY, {}), [name]: value });
  }
  changed();
}

// ── haptics ─────────────────────────────────────────────────────────

export function haptic(pattern: number | number[] = 35) {
  if (!getPrefs().haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported — the visual state is the real feedback */
  }
}

// ── sound ───────────────────────────────────────────────────────────

/**
 * Every cue is synthesised. WebAudio is in every browser we target, and a
 * bundled mp3 is bytes plus a fetch that fails exactly when the gym wifi does.
 *
 * One shared AudioContext: iOS caps how many a page may create, and a context
 * built during a user gesture stays unlocked for the ones that follow.
 * ponytail: four hardcoded cues. If this grows past a handful, or wants real
 * samples, move to an `<audio>` sprite — but not before.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    const Ctx = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!Ctx) return null;
    if (!ctx) ctx = new Ctx();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface Note {
  /** Hz. */
  f: number;
  /** Seconds from the start of the cue. */
  at: number;
  /** Seconds. */
  dur?: number;
  /** Peak gain, 0–1. */
  vol?: number;
}

const CUES: Record<string, Note[]> = {
  /** Set logged — one short, dry click. It fires many times a session. */
  set: [{ f: 660, at: 0, dur: 0.07, vol: 0.16 }],
  /** Rest over — the two-tone chime from the original rest timer. */
  rest: [
    { f: 880, at: 0 },
    { f: 1320, at: 0.18 },
  ],
  /** Rank up, medal, level up — a rising major triad. */
  celebrate: [
    { f: 659.25, at: 0 },
    { f: 830.61, at: 0.11 },
    { f: 987.77, at: 0.22, dur: 0.4 },
  ],
  /** Session complete — same shape, an octave of resolution on the end. */
  finish: [
    { f: 523.25, at: 0 },
    { f: 783.99, at: 0.12 },
    { f: 1046.5, at: 0.26, dur: 0.5 },
  ],
};

export type Cue = keyof typeof CUES;

export function sfx(cue: Cue) {
  if (!getPrefs().sfx) return;
  try {
    const a = audio();
    if (!a) return;
    for (const n of CUES[cue]) {
      const osc = a.createOscillator();
      const gain = a.createGain();
      const t = a.currentTime + n.at;
      const dur = n.dur ?? 0.22;
      osc.type = 'sine';
      osc.frequency.value = n.f;
      // Exponential ramps only: a linear one from zero clicks, and
      // exponentialRamp cannot start at exactly 0.
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(n.vol ?? 0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(a.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  } catch {
    /* audio is a nicety; never let it break the logging path */
  }
}

/** The usual pairing: a buzz and a cue together. */
export function cue(name: Cue, pattern?: number | number[]) {
  sfx(name);
  haptic(pattern);
}

// ── self-check ──────────────────────────────────────────────────────
export const __selfcheck = () => {
  // Every cue must be ordered and finite, or `osc.stop` lands before `start`
  // and the note never sounds — silently, because WebAudio does not throw.
  for (const [name, notes] of Object.entries(CUES)) {
    if (!notes.length) throw new Error(`feedback: cue "${name}" is silent`);
    let prev = -1;
    for (const n of notes) {
      if (!(n.f > 20 && n.f < 20000)) throw new Error(`feedback: "${name}" is outside hearing`);
      if (!(n.at >= prev)) throw new Error(`feedback: "${name}" plays out of order`);
      prev = n.at;
    }
  }
  return 'feedback ok';
};
