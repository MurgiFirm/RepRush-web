import type { Transition, Variants } from 'framer-motion';

/**
 * Shared motion language for RepRush.
 * Everything physical (springs) so interactions feel weighty and alive,
 * not linear/robotic. Tuned to read as "fast but settled".
 */

export const spring = {
  /** quick UI feedback — taps, toggles, small reveals */
  snappy: { type: 'spring', stiffness: 420, damping: 32, mass: 0.7 } as Transition,
  /** default for cards / content entering */
  soft: { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 } as Transition,
  /** playful overshoot — celebratory moments, numbers landing */
  bouncy: { type: 'spring', stiffness: 480, damping: 20, mass: 0.8 } as Transition,
  /** slow, heavy — large surfaces, page chrome */
  gentle: { type: 'spring', stiffness: 150, damping: 24, mass: 1 } as Transition,
} as const;

export const ease = {
  out: [0.16, 1, 0.3, 1] as [number, number, number, number],
  inOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
  /** UIKit's drawer curve: fast out, a long gentle landing. The app's own. */
  drawer: [0.32, 0.72, 0, 1] as [number, number, number, number],
  /** Small things fading or sliding a short way. */
  soft: [0.25, 0.1, 0.25, 1] as [number, number, number, number],
  /** A sheet leaving: it eases away, then gathers speed off the edge. */
  leave: [0.3, 0, 0.8, 0.5] as [number, number, number, number],
};

// ════════════════════════════════════════════════════════════════════
// The liquid-glass motion language. docs/design/DESIGN.md § Motion.
//
// Ported from the reference app's `Fluid` and `GlassMotion` objects. Compose
// writes a spring as (damping ratio ζ, stiffness k); framer-motion wants
// (stiffness, damping c). With mass 1, `c = 2ζ√k` — every number below is that
// conversion of a designed value, not a re-tune, so the feel is the reference's
// exactly. The table is in docs/design/PORTING.md.
// ════════════════════════════════════════════════════════════════════

/**
 * How springy the glass moves: multipliers on the designed physics, so
 * [normal] is the design exactly. `bounce` 0.5 is the design (higher overshoots
 * more); `speed` scales stiffness; `press` how far a control swells under the
 * finger; `wobble` the release jiggle; `stretch` the lean toward a dragging
 * finger; `bloom` how much a long-pressed control grows.
 */
export interface MotionStyle {
  bounce: number;
  speed: number;
  press: number;
  wobble: number;
  stretch: number;
  bloom: number;
}

export const MOTION_STYLES = {
  calm: { bounce: 0.2, speed: 1.45, press: 0.6, wobble: 0, stretch: 0.5, bloom: 0.5 },
  normal: { bounce: 0.5, speed: 1, press: 1, wobble: 1, stretch: 1, bloom: 1 },
  bouncy: { bounce: 0.75, speed: 0.92, press: 1.3, wobble: 1.6, stretch: 1.2, bloom: 1.2 },
  jelly: { bounce: 0.95, speed: 0.82, press: 1.6, wobble: 2.2, stretch: 1.5, bloom: 1.5 },
} as const satisfies Record<string, MotionStyle>;

export type MotionStyleId = keyof typeof MOTION_STYLES;

/**
 * Module state rather than React state, deliberately: every spec below is a
 * *function*, read at the moment an animation starts, so changing the setting
 * applies to the next animation everywhere without re-rendering the app. The
 * reference app's `MotionSettings` is the same shape for the same reason.
 */
const settings = {
  style: MOTION_STYLES.bouncy as MotionStyle,
  /** Multiplies every tween's time: 1 is the design. */
  duration: 1,
  reduced: false,
};

export const motionStyle = () => settings.style;

export function setMotionStyle(style: MotionStyleId | MotionStyle) {
  settings.style = typeof style === 'string' ? MOTION_STYLES[style] : style;
}

export function setMotionDuration(d: number) {
  settings.duration = clamp(d, 0.3, 3);
}

/**
 * `prefers-reduced-motion` is honoured in exactly one place: here. Every spec
 * collapses to an instant transition, so no component ever branches on it and
 * no component can forget to. Called by `<GlassBoot/>`.
 */
export function setReducedMotion(on: boolean) {
  settings.reduced = on;
}

export const reducedMotion = () => settings.reduced;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** A designed damping ratio at the user's bounce: calmer at 0, springier at 1. */
const damping = (designed: number) =>
  clamp(designed * (1 + (0.5 - settings.style.bounce) * 1.2), 0.12, 0.98);

const stiffness = (designed: number) => designed * clamp(settings.style.speed, 0.4, 2.5);

/**
 * A spring from its *designed* (ζ, k), scaled by the user's setting. Mass is 1,
 * so `damping = 2ζ√k` — see the header.
 */
function sp(zeta: number, k: number): Transition {
  if (settings.reduced) return { duration: 0 };
  const stiff = stiffness(k);
  return {
    type: 'spring',
    stiffness: stiff,
    damping: 2 * damping(zeta) * Math.sqrt(stiff),
    mass: 1,
    // The platform default (1% of the way) cuts a tall menu's last swing short
    // by a visible step; a twentieth of that leaves nothing to see.
    restDelta: 0.0005,
  };
}

const ms = (designed: number) => (designed * settings.duration) / 1000;

function tw(designed: number, curve = ease.drawer): Transition {
  if (settings.reduced) return { duration: 0 };
  return { duration: ms(designed), ease: curve };
}

/**
 * Motion for everything that is not a glass control: screens, sheets, dialogs,
 * menus, cards, chips, toasts. A quick start and a long, soft landing, never
 * past the target.
 */
export const fluid = {
  /** A screen pushed in. */
  push: () => tw(420),
  /** A screen popped (Back): a touch quicker than the push. */
  pop: () => tw(360),
  /** A sheet, a dialog, a card rising. */
  rise: () => tw(400),
  /** Anything going away. */
  dismiss: () => tw(260),
  /** A sheet leaving: it gathers speed off the edge rather than sinking slowly. */
  sheetLeave: () => tw(240, ease.leave),
  /** Small changes: a title swapping, a chip lighting, an icon turning. */
  quick: () => tw(260),
  /** Fades. */
  fade: () => tw(200, ease.soft),
  /** A value following something (an interrupted drag, a moving target). */
  follow: () => sp(1, 520),
  /** A finger on a flat surface (cards, rows): it sinks fast … */
  pressIn: () => sp(1, 1800),
  /** … and comes back softly, never past rest. */
  pressOut: () => sp(1, 420),
  /** How far a flat pressable sinks. */
  pressedScale: 0.97,
  /** A tap shorter than this still plays the whole press. */
  minPressMs: 90,
} as const;

/**
 * The glass's own motion. Overshoot belongs on transforms (scale, translate,
 * rotate), never on opacity, where it flickers.
 */
export const glassMotion = {
  /** Alpha and colour. Never bounces. */
  settle: () => sp(1, 1500),
  /** A menu unfolding: its width leads and settles with a soft overshoot. */
  unfold: () => sp(0.68, 420),
  /** The menu's height, a beat behind its width. */
  unfoldLag: () => sp(0.6, 340),
  /** Springs open: capsules, chevrons, thumbs, dialogs, toasts. */
  morph: () => sp(0.58, 420),
  /** A small thing popping into place. */
  pop: () => sp(0.45, 500),
  /** A popover folding back into its button: quick, and it lands without a step. */
  fold: () => sp(1, 900),
  /** A control changing shape (a timer pill growing). */
  shape: () => sp(Math.max(0.6, 0.46), 105),
  /** …and shrinking back. */
  shapeBack: () => sp(Math.max(0.62, 0.46), 125),
  /** A glass button opening into its menu: one spring for the whole pour. */
  morphOpen: () => sp(Math.max(0.6, 0.3), 150),
  /** The menu flowing back into its button: unhurried, no bounce. */
  morphClose: () => sp(1, 150),
} as const;

/**
 * The press springs, used by `usePress()`. Separate from the two families
 * above because a press is driven by a pointer, not by a state change.
 */
export const pressMotion = {
  down: () => sp(0.66, 620),
  up: () => sp(0.5, 380),
  lean: () => sp(0.52, 360),
  wobble: () => sp(0.42, 420),
  bloomIn: () => sp(0.52, 340),
  bloomOut: () => sp(0.46, 420),
  /** The light never bounces: it rises with the finger and fades when it lifts. */
  glowIn: () => sp(1, 900),
  glowOut: () => sp(1, 380),
  /** Initial velocity of the release jiggle. 34 peaks near 1. */
  wobbleKick: 34,
  /** Android's long-press timeout, which is what a hold is measured against. */
  longPressMs: 500,
} as const;

// ── Reusable variants ───────────────────────────────────────────────

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: spring.soft },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.35, ease: ease.out } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.94 },
  show: { opacity: 1, scale: 1, transition: spring.snappy },
};

export const slideDown: Variants = {
  hidden: { opacity: 0, y: -14 },
  show: { opacity: 1, y: 0, transition: spring.soft },
};

export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: -22 },
  show: { opacity: 1, x: 0, transition: spring.soft },
};

/** Parent that staggers its direct motion children. */
export const stagger = (gap = 0.06, delay = 0.04): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

export const staggerContainer: Variants = stagger();

/** Page-level enter — pairs with the PageTransition wrapper. */
export const pageVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { ...spring.gentle, when: 'beforeChildren', staggerChildren: 0.055 },
  },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2, ease: ease.inOut } },
};

/** Tap / hover presets for interactive press feedback. */
export const press = {
  whileTap: { scale: 0.95 },
  whileHover: { scale: 1.02 },
  transition: spring.snappy,
};

export const pressSubtle = {
  whileTap: { scale: 0.97 },
  transition: spring.snappy,
};
