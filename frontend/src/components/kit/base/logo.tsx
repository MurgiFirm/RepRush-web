/**
 * The mark (a dumbbell with a bolt for a grip) and the mark with the name.
 *
 * Load-bearing: under 24 px the mark switches to the solid drawing, because the
 * full one's gaps blur together. `on="red"` is for the logo on a red block,
 * where the theme's colours would vanish.
 */
import { LETTERS, LETTERS_WIDTH, mark, markSmall } from './logo-paths';

type On = 'theme' | 'red';

const paint = (on: On): [string, string] =>
  on === 'red' ? ['#FFFFFF', 'rgb(var(--k-ink))'] : ['rgb(var(--k-fg))', 'rgb(var(--k-rush))'];

export function Logo({ size = 40, on = 'theme' }: { size?: number; on?: 'theme' | 'red' }) {
  return (
    <svg width={size} height={size} viewBox="-3 -3 106 106" className="shrink-0" role="img" aria-label="RepRush">
      {(size < 24 ? markSmall : mark)(...paint(on))}
    </svg>
  );
}

// Mark, gap and lettering on one baseline, as the design's wordmark() lays them out.
const BOX_W = LETTERS_WIDTH + 172;
const BOX_H = 132;

/** `height` is the whole box; it comes out about 6.6 times as wide. Never under 90 px wide. */
export function Wordmark({ height = 32, on = 'theme' }: { height?: number; on?: 'theme' | 'red' }) {
  const [plate, bolt] = paint(on);
  return (
    <svg
      width={(BOX_W * height) / BOX_H}
      height={height}
      viewBox={`-4 -16 ${BOX_W} ${BOX_H}`}
      className="max-w-full shrink-0"
      role="img"
      aria-label="RepRush"
    >
      <g transform="translate(0 -12) scale(1.24)">{mark(plate, bolt)}</g>
      <path transform="translate(148 0)" fill={plate} d={LETTERS} />
    </svg>
  );
}
