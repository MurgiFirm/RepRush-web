'use client';
/**
 * The app around the screens: the tab bar on phones, the rail from 900 px, and
 * whatever is docked above the tabs.
 *
 * Load-bearing: the dock's height is written to `--k-dock` on <html>, which is
 * how `Screen`, `foot` and toasts keep clear of it. Each tab's last address and
 * scroll place live in this module, for as long as the app is open.
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { IconName } from '../types';
import { feel } from '../base/feel';
import { Icon } from '../base/icon';
import { Wordmark } from '../base/logo';
import { lessMotion } from '../base/motion';
import { useGo } from './nav';
import { TAB_ROOTS, isTab, tabOf, tabTap, type TabMemory } from './nav-rules';

type Tab = (typeof TAB_ROOTS)[number];

const TABS: Record<Tab, { label: string; icon: IconName }> = {
  '/workout': { label: 'Train', icon: 'dumbbell' },
  '/home': { label: 'Home', icon: 'home' },
  '/ranks': { label: 'Ranks', icon: 'plate' },
  '/friends': { label: 'Friends', icon: 'friends' },
  '/profile': { label: 'Profile', icon: 'user' },
};

const places: TabMemory['tabs'] = {};
/** Where to scroll once the tab just tapped is drawn. */
let landing: number | null = null;

const plain = (e: MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey);

/**
 * The five tabs. The pill slides to `active`; the icon pops when it changes.
 * `onTab` handles a tap; without it the links are only drawn (the kit page).
 */
export function TabBar({ active, onTab, label = 'Main' }: { active: string | null; onTab?: (tab: string) => void; label?: string }) {
  const at = TAB_ROOTS.findIndex((t) => t === active);
  const was = useRef(at);
  const [popped, setPopped] = useState(-1);
  useEffect(() => {
    if (was.current !== at) setPopped(at);
    was.current = at;
  }, [at]);

  return (
    <nav aria-label={label} className="ks-tabs border-t-2 border-line bg-surface">
      <div className="relative mx-auto flex max-w-[480px] px-2.5">
        {at >= 0 && (
          <span aria-hidden className="pointer-events-none absolute inset-x-2.5 top-0">
            <motion.span
              className="flex w-1/5 justify-center"
              initial={false}
              animate={{ x: `${at * 100}%` }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            >
              <span className="h-8 w-[52px] rounded-small bg-raise" />
            </motion.span>
          </span>
        )}
        {TAB_ROOTS.map((tab, i) => (
          <a
            key={tab}
            href={tab}
            aria-current={i === at ? 'page' : undefined}
            onClick={(e) => {
              if (!plain(e)) return;
              e.preventDefault();
              onTab?.(tab);
            }}
            className={cn(
              'ks-tab k-press relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-small t-xs font-bold',
              i === at ? 'text-rush-text' : 'text-mute',
            )}
          >
            <span className={cn('flex h-8 items-center', i === popped && 'ks-pop')}>
              <Icon name={TABS[tab].icon} />
            </span>
            <span className="ks-label max-w-full truncate">{TABS[tab].label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

/** The side tabs from 900 px, on every page. */
function Rail({ active, onTab, path }: { active: string | null; onTab: (tab: string) => void; path: string }) {
  const go = useGo();
  const row = 'ks-hover flex min-h-12 items-center gap-3 rounded-btn px-3 t-body font-bold';
  return (
    <nav aria-label="Main" className="kit ks-rail fixed inset-y-0 left-0 z-40 flex-col gap-1 overflow-y-auto border-r-2 border-line p-4">
      <div className="pb-4">
        <Wordmark height={28} />
      </div>
      {TAB_ROOTS.map((tab) => (
        <a
          key={tab}
          href={tab}
          aria-current={tab === active ? 'page' : undefined}
          onClick={(e) => {
            if (!plain(e)) return;
            e.preventDefault();
            onTab(tab);
          }}
          className={cn(row, tab === active && 'bg-raise')}
        >
          <span className={tab === active ? 'text-rush' : 'text-mute'}>
            <Icon name={TABS[tab].icon} />
          </span>
          {TABS[tab].label}
        </a>
      ))}
      <a
        href="/settings"
        aria-current={path === '/settings' ? 'page' : undefined}
        onClick={(e) => {
          if (!plain(e)) return;
          e.preventDefault();
          feel('tick');
          go('/settings');
        }}
        className={cn(row, 'mt-auto', path === '/settings' && 'bg-raise')}
      >
        <span className="text-mute">
          <Icon name="gear" />
        </span>
        Settings
      </a>
    </nav>
  );
}

export function AppFrame({ children, dock }: { children: ReactNode; dock?: ReactNode }) {
  const path = usePathname() ?? '/';
  const go = useGo();
  const docked = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const before = useRef(path);
  const active = tabOf(path);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('ks-framed');
    const measure = new ResizeObserver(() => {
      const height = docked.current?.offsetHeight ?? 0;
      root.style.setProperty('--k-dock', `${height}px`);
      root.toggleAttribute('data-ks-dock', height > 0);
    });
    measure.observe(docked.current!, { box: 'border-box' });
    const scrolled = () => {
      const here = window.location.pathname + window.location.search;
      const tab = tabOf(here);
      if (tab) places[tab] = { path: here, y: window.scrollY };
    };
    scrolled();
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      measure.disconnect();
      window.removeEventListener('scroll', scrolled);
      root.classList.remove('ks-framed');
      root.removeAttribute('data-ks-dock');
      root.style.removeProperty('--k-dock');
    };
  }, []);

  useEffect(() => {
    const from = TAB_ROOTS.findIndex((t) => t === tabOf(before.current));
    const to = TAB_ROOTS.findIndex((t) => t === tabOf(path));
    before.current = path;
    // A tab change also slides 12 px from the side you came from (MOTION.md).
    if (from >= 0 && to >= 0 && from !== to && !lessMotion())
      page.current?.animate(
        [{ transform: `translateX(${to > from ? 12 : -12}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 220, easing: 'ease-out' },
      );
    if (landing === null) return;
    const y = landing;
    landing = null;
    // The page may still be growing from its saved data.
    let frames = 30;
    const settle = () => {
      window.scrollTo(0, y);
      if (frames-- > 0 && Math.abs(window.scrollY - y) > 1) requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
  }, [path]);

  const onTab = (tab: string) => {
    feel('tick');
    const here = window.location.pathname + window.location.search;
    const move = tabTap(tab, window.scrollY, { here, tabs: places });
    if (move.kind === 'top') window.scrollTo({ top: 0, behavior: lessMotion() ? 'auto' : 'smooth' });
    if (move.kind === 'go') {
      landing = move.y || null;
      go(move.to);
    }
  };

  return (
    <div className="ks-framed-area">
      <Rail active={active} onTab={onTab} path={path} />
      <div ref={page}>{children}</div>
      <div ref={docked} className="ks-dock fixed right-0 z-40">
        {dock && <div className="kit ks-docked mx-auto max-w-[480px]">{dock}</div>}
        {isTab(path) && (
          <div className="kit ks-docked">
            <TabBar active={active} onTab={onTab} />
          </div>
        )}
      </div>
    </div>
  );
}
