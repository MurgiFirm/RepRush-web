'use client';
/**
 * Cards, the rows that go in them, and the headings over them.
 *
 * Load-bearing: a tappable row is one control stretched over the row (`kc-tap`),
 * so an `end` with its own button is its neighbour and never inside it, and a
 * switch row is one switch to a screen reader, not a row and a switch.
 */
import { motion } from 'framer-motion';
import { Children, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Tier } from '@/lib/ranks';
import type { IconName, Press } from '../types';
import { TIER_HEX } from '../game/tiers';
import { Icon } from '../base/icon';
import { ICONS } from '../base/icon-paths';
import { feel } from '../base/feel';
import { pop } from '../base/motion';
import { usePress } from './press';
import { Pressable } from './pressable';
import { SwitchControl, type SwitchProps } from './switch';

const GAPS = { tight: 'gap-2', normal: 'gap-3', loose: 'gap-5' };
const TONES = {
  surface: 'border-line bg-surface',
  rush: 'border-rush bg-rush text-ink',
  // In a light skin the page is chalk too, so there the card needs its edge.
  chalk: 'border-chalk bg-chalk text-ink [:root.light_&]:border-line',
  dashed: 'border-dashed border-line',
};

export type CardProps = Partial<Press> & {
  children: ReactNode;
  gap?: 'tight' | 'normal' | 'loose';
  tone?: 'surface' | 'rush' | 'chalk' | 'dashed';
  hero?: boolean;
  /** Painted in a rank's colour, with ink words. A bar inside gets a dim track. */
  tier?: Tier;
  /** A red edge: this one is yours, or next. */
  marked?: boolean;
  /** No padding. */
  flush?: boolean;
  /** A line between the children. */
  divided?: boolean;
  label?: string;
};

export function Card({ children, gap = 'normal', tone = 'surface', tier, hero, marked, flush, divided, label, onPress, href }: CardProps) {
  const press = usePress({ onPress, href });
  const className = cn(
    'kc-card flex min-w-0 flex-col border-2',
    GAPS[gap],
    tier ? 'kc-tier text-ink' : TONES[tone],
    marked && 'border-rush',
    hero ? 'rounded-hero' : 'rounded-card',
    flush ? 'overflow-hidden' : hero ? 'px-5 py-6' : 'p-4',
  );
  // Titan's red is too dark under small ink words, so its card is a shade lighter.
  const paint = tier && (tier === 'titan' ? '#EC5E5E' : TIER_HEX[tier]);
  const style = paint ? { background: paint, borderColor: paint } : undefined;
  const inside = divided
    ? Children.toArray(children).flatMap((child, i) =>
        i ? [<span key={`line-${i}`} aria-hidden className="h-0.5 shrink-0 bg-line" />, child] : [child])
    : children;

  if (onPress || href) {
    return (
      <Pressable run={press.run} href={href} aria-label={label} style={style} className={cn(className, 'kc-scale w-full select-none text-left')}>
        {inside}
      </Pressable>
    );
  }
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className={className} style={style}>
      {inside}
    </div>
  );
}

/** A small heading, a card of rows, and an optional note under it. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h2 id={id} className="t-s font-black [overflow-wrap:anywhere]">{title}</h2>
      <div role="group" aria-labelledby={id} className="flex flex-col">
        <Card gap="tight">{children}</Card>
      </div>
      {note && <p className="t-s text-mute">{note}</p>}
    </div>
  );
}

function HeadAction({ label, onPress, href }: Press & { label: string }) {
  const press = usePress({ onPress, href });
  return (
    <Pressable
      run={press.run}
      href={href}
      // 44 px to touch without making the heading taller.
      className="kc-scale t-s -my-3 ml-auto flex min-h-11 min-w-11 shrink-0 select-none items-center justify-end rounded-small font-bold text-rush-text"
    >
      {label}
    </Pressable>
  );
}

export function SectionHead({ title, end, action }: { title: string; end?: string; action?: Press & { label: string } }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="t-d3 min-w-0 [overflow-wrap:anywhere]">{title}</h2>
      {action ? <HeadAction {...action} /> : end && <span className="t-s ml-auto font-bold text-rush-text">{end}</span>}
    </div>
  );
}

/** An icon name draws the boxed icon; anything else is shown as it is. */
function Lead({ lead }: { lead?: IconName | ReactNode }) {
  if (lead === undefined || lead === null || lead === false || lead === '') return null;
  if (typeof lead === 'string' && Object.hasOwn(ICONS, lead)) {
    return (
      <span className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-icon bg-raise">
        <Icon name={lead as IconName} size={22} />
      </span>
    );
  }
  return <span className="flex shrink-0 items-center">{lead}</span>;
}

/** Title over sub, two lines each at most, and always able to narrow. */
function Words({ title, sub, id, danger }: { title: ReactNode; sub?: ReactNode; id?: string; danger?: boolean }) {
  return (
    <span className="flex min-w-0 flex-[1_1_min(5.5rem,100%)] flex-col [overflow-wrap:anywhere]">
      <span id={id && `${id}-title`} className={cn('line-clamp-2 font-bold leading-[1.4]', danger && 'text-rush-text')}>{title}</span>
      {sub && <span id={id && `${id}-sub`} className="t-s line-clamp-2 text-mute">{sub}</span>}
    </span>
  );
}

const ROW = 'flex min-h-[3.25rem] min-w-0 flex-wrap items-center gap-3';
const MARKS = { next: 20, more: 24, down: 20 };

export type ListRowProps = Partial<Press> & {
  title: ReactNode;
  sub?: ReactNode;
  lead?: IconName | ReactNode;
  end?: 'next' | 'more' | 'down' | 'none' | ReactNode;
  danger?: boolean;
};

export function ListRow({ title, sub, lead, end, danger, onPress, href }: ListRowProps) {
  const goes = !!(onPress || href);
  const press = usePress({ onPress, href });
  const kind = end === undefined ? (goes ? 'next' : 'none') : end;
  const mark = kind === 'next' || kind === 'more' || kind === 'down' ? (kind as keyof typeof MARKS) : null;
  const own = mark || kind === 'none' ? null : (kind as ReactNode);

  const inside = (
    <>
      <Lead lead={lead} />
      {/* The mark stays beside the words when they move down a line. */}
      <span className="flex min-w-0 flex-[1_1_min(5.5rem,100%)] items-center gap-3">
        <Words title={title} sub={sub} danger={danger} />
        {mark && <span className="flex shrink-0 text-mute"><Icon name={mark} size={MARKS[mark]} /></span>}
      </span>
    </>
  );
  if (!goes) {
    return (
      <div className={ROW}>
        {inside}
        {own && <div className="ml-auto flex max-w-full items-center">{own}</div>}
      </div>
    );
  }
  return (
    <div className="kc-row relative flex min-w-0 flex-wrap items-center gap-3">
      <Pressable run={press.run} href={href} className={cn(ROW, 'kc-tap flex-[1_1_min(8rem,100%)] select-none rounded-small text-left')}>
        {inside}
      </Pressable>
      {own && <div className="kc-end relative z-10 ml-auto flex max-w-full items-center">{own}</div>}
    </div>
  );
}

export function SwitchRow({
  title, sub, lead, ...rest
}: { title: string; sub?: string; lead?: IconName | ReactNode } & Omit<SwitchProps, 'label'>) {
  const id = useId();
  return (
    <div className={cn(ROW, 'kc-row relative')}>
      <Lead lead={lead} />
      <Words title={title} sub={sub} id={id} />
      <SwitchControl {...rest} labelledBy={`${id}-title`} describedBy={sub ? `${id}-sub` : undefined} className="kc-tap ml-auto" />
    </div>
  );
}

/** The green square tick, or the red round one. */
export function Tick({ on, round }: { on: boolean; round?: boolean }) {
  const shape = round ? 'rounded-full' : 'rounded-small';
  return (
    <span
      role="img"
      aria-label={on ? 'Done' : 'Not done'}
      className={cn('relative flex shrink-0 bg-raise', round ? 'h-7 w-7' : 'h-9 w-9', shape)}
    >
      {on && (
        <motion.span {...pop()} className={cn('absolute inset-0 flex items-center justify-center text-ink', shape, round ? 'bg-rush' : 'bg-done')}>
          <Icon name="check" size={round ? 18 : 22} />
        </motion.span>
      )}
    </span>
  );
}

export function CheckRow({
  title, sub, lead, on, onChange,
}: {
  title: string;
  sub?: string;
  lead?: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  const press = usePress({ onPress: () => { feel('tick'); onChange(!on); } });
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-labelledby={`${id}-title`}
      aria-describedby={sub ? `${id}-sub` : undefined}
      onClick={press.run}
      className={cn(ROW, 'kc-scale w-full select-none rounded-small text-left')}
    >
      <Lead lead={lead} />
      <Words title={title} sub={sub} id={id} />
      <span aria-hidden className="ml-auto flex"><Tick on={on} /></span>
    </button>
  );
}
