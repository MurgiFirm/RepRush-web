'use client';
/**
 * The tabs at the top of a screen: equal widths, one pill that slides.
 *
 * Why it measures itself: four labels must fit at 320 px and at 200% text. They
 * shrink first, then go two or one to a row, before any would be cut or split.
 * Load-bearing: with `href` they are plain links (`aria-current`), not tabs, so
 * arrows never navigate by surprise.
 */
import { motion } from 'framer-motion';
import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import { feel } from '../base/feel';
import { groupKeys } from './roving';
import { usePress } from './press';
import { Pressable } from './pressable';
import { snap } from './snap';

type Tab<V> = { value: V; label: string; href?: string };

function TabItem({
  label, href, on, pill, onPress,
}: {
  label: string;
  href?: string;
  on: boolean;
  pill: string;
  onPress: () => void;
}) {
  const press = usePress({ href, onPress: () => { if (!on) feel('tick'); onPress(); } });
  return (
    <Pressable
      run={press.run}
      href={href}
      data-kc-item
      {...(href ? { 'aria-current': on ? 'page' : undefined } : { role: 'tab', 'aria-selected': on, tabIndex: on ? 0 : -1 })}
      className={cn(
        'kc-scale relative flex min-h-[2.375rem] min-w-0 flex-1 select-none items-center justify-center rounded-[11px] px-0.5 text-center font-black after:absolute after:inset-x-0 after:-inset-y-[3px]',
        on ? 'text-page' : 'text-mute',
      )}
    >
      {on && <motion.span aria-hidden layoutId={pill} transition={snap()} className="absolute inset-0 rounded-[11px] bg-fg" />}
      <span className="kc-seg-label kc-fade relative whitespace-nowrap">{label}</span>
    </Pressable>
  );
}

export function SegmentedTabs<V>({
  label, tabs, value, onChange,
}: {
  label: string;
  tabs: Tab<V>[];
  value: V;
  onChange?: (v: V) => void;
}) {
  const pill = useId();
  const box = useRef<HTMLDivElement>(null);
  const links = tabs.some((t) => t.href);
  const words = tabs.map((t) => t.label).join('\n');

  // Full size, small, two to a row, one to a row. Set on the node: no render needed.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const tight = () =>
      Array.from(el.querySelectorAll<HTMLElement>('.kc-seg-label')).some(
        (l) => l.offsetWidth > l.parentElement!.clientWidth - 4,
      );
    const fit = () => {
      for (const step of ['0', '1', '2', '3']) {
        el.dataset.fit = step;
        if (!tight()) break;
      }
    };
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    fit();
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [words]);

  return (
    <div
      ref={box}
      role={links ? 'navigation' : 'tablist'}
      aria-label={label}
      onKeyDown={links ? undefined : (e) => groupKeys(e, (i) => onChange?.(tabs[i].value))}
      className="kc-seg flex w-full rounded-icon bg-surface p-1"
    >
      {tabs.map((t) => (
        <TabItem
          key={String(t.value)}
          label={t.label}
          href={t.href}
          on={t.value === value}
          pill={pill}
          onPress={() => onChange?.(t.value)}
        />
      ))}
    </div>
  );
}
