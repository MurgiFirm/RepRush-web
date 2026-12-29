'use client';
/**
 * The kit's charts: gauge, bars, line and donut, drawn from the numbers.
 *
 * Why not recharts: four small shapes, no tooltips, and the design's own strokes.
 *
 * Load-bearing: each drawing is one `img` named by `label`, with its values in a
 * hidden list beside it (inside an `img` they would never be read). Only
 * transform and opacity move.
 */
import { useId, useRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { fade } from '../base/motion';
import type { Tone } from '../types';
import { Count, useTween, useWidth } from './anim';
import { num } from './format';
import { toneColor } from './tiers';

const real = (n: number) => (Number.isFinite(n) ? n : 0);
const safeId = (id: string) => `kg${id.replace(/[^a-z0-9]/gi, '')}`;

function Values({ items }: { items: string[] }) {
  return (
    <ul className="sr-only">
      {(items.length ? items : ['No data']).map((t, i) => <li key={i}>{t}</li>)}
    </ul>
  );
}

const ARC = 'M12 60A48 48 0 0 1 108 60';

/** A half ring, `value` 0 to 100, with the percentage under it. `size` is its width. */
export function Gauge({ value, label, size = 120 }: { value: number; label: string; size?: number }) {
  const v = Math.min(100, Math.max(0, real(value)));
  const clip = safeId(useId());
  const fill = useRef<SVGPathElement>(null);
  const start = useRef<SVGCircleElement>(null);
  const end = useRef<SVGCircleElement>(null);
  // The full half ring turns into place from below the baseline, where it is clipped away.
  useTween(`gauge:${label}`, [v], ([now]) => {
    const turn = Math.min(100, Math.max(0, now)) * 1.8;
    fill.current?.setAttribute('transform', `rotate(${turn - 180} 60 60)`);
    end.current?.setAttribute('transform', `rotate(${turn} 60 60)`);
    start.current?.setAttribute('opacity', now > 0 ? '1' : '0');
    end.current?.setAttribute('opacity', now > 0 ? '1' : '0');
  });
  const text = `${Math.round(v)}%`;
  // The figure sits between the ring's two ends; "100%" is the widest it gets.
  const figure = size < 100 ? 't-d4' : size < 120 || text === '100%' ? 't-d3' : 't-d2';
  const big = figure === 't-d2';

  return (
    // rem, so the drawing and its figure grow with the person's text size together.
    <div className="kg-own flex max-w-full shrink-0 flex-col items-center" style={{ width: `${size / 16}rem` }}>
      <div role="img" aria-label={`${label}: ${text}`} className="w-full">
        <svg width="100%" viewBox="0 0 120 67" className="block" aria-hidden>
          <clipPath id={clip}>
            <rect x={0} y={0} width={120} height={60} />
          </clipPath>
          <path d={ARC} fill="none" stroke="rgb(var(--k-raise))" strokeWidth={13} strokeLinecap="round" />
          <g clipPath={`url(#${clip})`}>
            <path ref={fill} d={ARC} fill="none" stroke="rgb(var(--k-rush))" strokeWidth={13} transform="rotate(-180 60 60)" />
          </g>
          <circle ref={start} cx={12} cy={60} r={6.5} fill="rgb(var(--k-rush))" opacity={0} />
          <circle ref={end} cx={12} cy={60} r={6.5} fill="rgb(var(--k-rush))" opacity={0} />
        </svg>
        <div
          className={cn('text-center tabular-nums', figure)}
          style={{ fontSize: `min(${big ? 1.5 : figure === 't-d3' ? 1.125 : 0.9375}rem, ${big ? 20 : 17}cqw)`, marginTop: big ? '-12%' : '-10%' }}
          aria-hidden
        >
          <Count text={text} />
        </div>
      </div>
      <Values items={[text]} />
    </div>
  );
}

/**
 * Upright bars, tallest to `height`. `mark` (an index) is red. Zero is a 4 px
 * stub. Labels of one or two letters (weekdays) are written underneath.
 */
export function Bars({
  label, data, mark, height = 80,
}: {
  label: string;
  data: { label: string; value: number; text?: string }[];
  mark?: number;
  height?: number;
}) {
  const [ref, width] = useWidth();
  const top = Math.max(0, ...data.map((d) => real(d.value)));
  const tall = data.map((d) => (top > 0 ? Math.max(4, (Math.max(0, real(d.value)) / top) * height) : 4));
  const slot = width / Math.max(1, data.length);
  const gap = Math.min(6, slot / 4);
  const bar = Math.max(1, (width - gap * (data.length - 1)) / Math.max(1, data.length));
  const rects = useRef<(SVGRectElement | null)[]>([]);
  useTween(`bars:${label}`, tall, (now) => {
    // Each bar is drawn at its final height above the baseline and scaled from it.
    tall.forEach((h, i) => rects.current[i]?.setAttribute('transform', `scale(1 ${Math.max(0, now[i] ?? h) / h})`));
  });
  const letters = data.length > 0 && data.every((d) => d.label.length <= 2);

  return (
    <div className="kg-own w-full min-w-0">
      <div ref={ref} role="img" aria-label={label} className="w-full">
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="block" aria-hidden>
          {!data.length && <rect y={height - 4} width={width} height={4} rx={2} fill="rgb(var(--k-line))" />}
          <g transform={`translate(0 ${height})`}>
            {tall.map((h, i) => (
              <rect
                key={i}
                ref={(el) => { rects.current[i] = el; }}
                x={i * (bar + gap)}
                y={-h}
                width={bar}
                height={h}
                rx={Math.min(4, bar / 2, h / 2)}
                fill={`rgb(var(--k-${i === mark ? 'rush' : 'mute'}))`}
              />
            ))}
          </g>
        </svg>
        {letters && (
          <div className="t-xs kg-days mt-2 flex font-bold text-mute" style={{ gap }} aria-hidden>
            {data.map((d, i) => <span key={i} className="min-w-0 flex-1 text-center">{d.label}</span>)}
          </div>
        )}
      </div>
      <Values items={data.map((d) => `${d.label}: ${d.text ?? num(d.value)}`)} />
    </div>
  );
}

/** Room around a line for its round ends. */
const PAD = 6;

/**
 * A trend over `x`. `target` is a dashed flat line, `forecast` a dotted run on
 * from the last point. A flat series sits in the middle; one point is a dot.
 */
export function Line({
  label, points, target, forecast, height = 120,
}: {
  label: string;
  points: { x: number; y: number; text?: string }[];
  target?: number;
  forecast?: { x: number; y: number };
  height?: number;
}) {
  const [ref, width] = useWidth();
  const clip = safeId(useId());
  const reveal = useRef<SVGRectElement>(null);
  const data = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => a.x - b.x);
  const goal = target !== undefined && Number.isFinite(target) ? target : null;
  const next = forecast && Number.isFinite(forecast.x) && Number.isFinite(forecast.y) && data.length ? forecast : null;

  const xs = [...data, ...(next ? [next] : [])].map((p) => p.x);
  const ys = [...data.map((p) => p.y), ...(next ? [next.y] : []), ...(goal === null ? [] : [goal])];
  const scale = (values: number[], from: number, to: number) => {
    const low = Math.min(...values);
    const span = Math.max(...values) - low;
    return (v: number) => (span > 0 ? from + ((v - low) / span) * (to - from) : (from + to) / 2);
  };
  const sx = scale(xs, PAD, width - PAD);
  const sy = scale(ys, height - PAD, PAD);
  const at = (p: { x: number; y: number }) => `${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`;
  const last = data[data.length - 1];

  useTween(`line:${label}`, [1], ([t]) => reveal.current?.setAttribute('transform', `scale(${Math.max(0, t)} 1)`));

  const stroke = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <div className="w-full min-w-0">
      <div ref={ref} role="img" aria-label={label} className="w-full">
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="block" aria-hidden>
          <clipPath id={clip}>
            <rect ref={reveal} width={width} height={height} />
          </clipPath>
          {goal !== null && (
            <path d={`M4 ${sy(goal)}H${width - 4}`} {...stroke} stroke="rgb(var(--k-mute))" strokeWidth={3} strokeDasharray="8 7" />
          )}
          {!data.length && goal === null && (
            <path d={`M${PAD} ${height / 2}H${width - PAD}`} {...stroke} stroke="rgb(var(--k-line))" strokeWidth={4} />
          )}
          {/* New numbers cross-fade; the first sight wipes in from the left. */}
          <motion.g key={JSON.stringify([data.map((p) => [p.x, p.y]), goal, next])} {...fade()}>
            <g clipPath={`url(#${clip})`}>
              {data.length === 1 && <circle cx={sx(last.x)} cy={sy(last.y)} r={5} fill="rgb(var(--k-rush))" />}
              {data.length > 1 && <path d={`M${data.map(at).join('L')}`} {...stroke} stroke="rgb(var(--k-rush))" strokeWidth={5} />}
              {next && <path d={`M${at(last)}L${at(next)}`} {...stroke} stroke="rgb(var(--k-rush))" strokeWidth={4} strokeDasharray="2 9" />}
            </g>
          </motion.g>
        </svg>
      </div>
      <Values
        items={[
          ...data.map((p) => p.text ?? num(p.y)),
          ...(goal === null ? [] : [`Target ${num(goal)}`]),
          ...(next ? [`Forecast ${num(next.y)}`] : []),
        ]}
      />
    </div>
  );
}

/** A point on the donut's ring, `deg` clockwise from the top. */
const ring = (deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(65 + 50 * Math.cos(a)).toFixed(2)} ${(65 + 50 * Math.sin(a)).toFixed(2)}`;
};

/** Shares of a whole. Parts of zero are left out; one part is an unbroken ring. */
export function Donut({
  label, parts, size = 130,
}: {
  label: string;
  parts: { label: string; value: number; tone: Tone }[];
  size?: number;
}) {
  const drawn = parts.filter((p) => real(p.value) > 0);
  const total = drawn.reduce((sum, p) => sum + p.value, 0);
  const spin = useRef<SVGGElement>(null);
  useTween(`donut:${label}`, [1], ([t]) => {
    spin.current?.setAttribute('transform', `rotate(${(t - 1) * 90} 65 65)`);
    spin.current?.setAttribute('opacity', String(Math.min(1, t)));
  });

  const circle = (color: string) => <circle cx={65} cy={65} r={50} fill="none" stroke={color} strokeWidth={24} />;
  let from = 0;
  const arcs: ReactNode =
    drawn.length < 2
      ? circle(drawn.length ? toneColor(drawn[0].tone) : 'rgb(var(--k-raise))')
      : drawn.map((p, i) => {
          const sweep = (p.value / total) * 360;
          // 2 degrees off each end, as the design cuts them; a sliver keeps what it has.
          const trim = sweep > 5 ? 2 : 0;
          const a = from + trim;
          const b = from + Math.max(sweep - trim, trim + 1);
          from += sweep;
          return (
            <path key={i} d={`M${ring(a)}A50 50 0 ${b - a > 180 ? 1 : 0} 1 ${ring(b)}`} fill="none" stroke={toneColor(p.tone)} strokeWidth={24} />
          );
        });

  return (
    <div className="max-w-full shrink-0" style={{ width: size }}>
      <div role="img" aria-label={label}>
        <svg width="100%" viewBox="0 0 130 130" className="block" aria-hidden>
          <motion.g key={parts.map((p) => `${p.tone}${p.value}`).join()} {...fade()}>
            <g ref={spin}>{arcs}</g>
          </motion.g>
        </svg>
      </div>
      <Values items={parts.map((p) => `${p.label}: ${num(p.value)}`)} />
    </div>
  );
}
