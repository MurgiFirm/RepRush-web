/**
 * The decisions behind going back and tapping a tab, as pure functions.
 *
 * Why apart from history.ts: these are the parts that are easy to get wrong and
 * can be checked without a browser (tools/checks/kit-shell.mjs).
 * Load-bearing: no imports, so the check can run this file alone.
 */

/** One history entry: its number, how many sheets it stands for, and its address. */
export type Entry = { n: number; ov: number; path: string };

export const TAB_ROOTS = ['/workout', '/home', '/ranks', '/friends', '/profile'] as const;

const pathOnly = (path: string) => path.split(/[?#]/)[0];

/** True on exactly the five tab pages: where the tab bar shows. */
export const isTab = (path: string): boolean => (TAB_ROOTS as readonly string[]).includes(pathOnly(path));

/** The tab a page belongs to (`/profile/settings` is Profile's), or null. */
export const tabOf = (path: string): string | null => {
  const p = pathOnly(path);
  return TAB_ROOTS.find((root) => p === root || p.startsWith(`${root}/`)) ?? null;
};

/**
 * What the back arrow does on entry number `here`: step back when the entry
 * before is the parent, else replace this page with the parent. So the arrow
 * always means the parent. A parent without a query matches any query.
 */
export function backTarget(places: (string | undefined)[], here: number, parent: string): 'back' | 'replace' {
  const before = places[here - 1];
  if (before === undefined) return 'replace';
  return (parent.includes('?') ? before : pathOnly(before)) === parent ? 'back' : 'replace';
}

export type TabMemory = { here: string; tabs: Record<string, { path: string; y: number }> };
export type TabMove = { kind: 'top' } | { kind: 'go'; to: string; y: number } | { kind: 'stay' };

/**
 * A tap on the tab `tab`. The current tab scrolls to the top, and from the top
 * goes to its first page. Another tab goes where it was left.
 */
export function tabTap(tab: string, scrollY: number, memory: TabMemory): TabMove {
  if (tabOf(memory.here) === tab) {
    if (scrollY > 0) return { kind: 'top' };
    return memory.here === tab ? { kind: 'stay' } : { kind: 'go', to: tab, y: 0 };
  }
  const left = memory.tabs[tab];
  return { kind: 'go', to: left?.path ?? tab, y: left?.y ?? 0 };
}

export type PopPlan =
  /** Let Next show the page the browser moved to. */
  | 'pass'
  /** Only sheet bookkeeping moved: Next must not hear of it. */
  | 'quiet'
  | 'close-top'
  /** The top sheet has unsaved typing: put the entry back, then let it ask. */
  | 'ask-top'
  /** Leaving a page with unsaved typing: put the entry back, then ask. */
  | 'ask-leave'
  /** Back from a link opened cold: show the parent instead. */
  | 'parent';

/** What to do about a move the person made with the browser's own Back or Forward. */
export function popPlan(
  from: Entry,
  to: Entry,
  s: { layers: number; topDirty: boolean; blocked: boolean; confirmed: boolean; up?: string | null },
): PopPlan {
  const back = to.n < from.n;
  const sheetMove = to.path === from.path && (from.ov > 0 || to.ov > 0);
  if (back && s.layers > 0 && sheetMove) return s.topDirty ? 'ask-top' : 'close-top';
  if (to.n !== from.n && !sheetMove && s.blocked && !s.confirmed) return 'ask-leave';
  if (back && s.up) return 'parent';
  return sheetMove ? 'quiet' : 'pass';
}

export function __selfcheck(): string {
  const eq = (got: unknown, want: unknown, what: string) => {
    if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`nav: ${what}: ${JSON.stringify(got)}`);
  };

  eq(backTarget(['/home', '/goals'], 1, '/home'), 'back', 'parent is before');
  eq(backTarget(['/ranks', '/goals'], 1, '/home'), 'replace', 'another page is before');
  eq(backTarget(['/goals'], 0, '/home'), 'replace', 'nothing is before');
  eq(backTarget(['/home?x=1', '/goals'], 1, '/home'), 'back', 'a query on the parent page');
  eq(backTarget(['/k?only=a', '/k'], 1, '/k?only=shell'), 'replace', 'a parent with a query is exact');
  eq(backTarget(['/goals', '/goals'], 1, '/home'), 'replace', 'the cold copy is not the parent');

  eq([isTab('/home'), isTab('/home?x=1'), isTab('/profile/store'), isTab('/homes')], [true, true, false, false], 'isTab');
  eq([tabOf('/profile/store'), tabOf('/settings')], ['/profile', null], 'tabOf');

  const memory = { here: '/home', tabs: { '/ranks': { path: '/ranks?view=x', y: 40 } } };
  eq(tabTap('/home', 300, memory), { kind: 'top' }, 'current tab, scrolled');
  eq(tabTap('/home', 0, memory), { kind: 'stay' }, 'current tab, at the top of its first page');
  eq(tabTap('/profile', 0, { ...memory, here: '/profile/store' }), { kind: 'go', to: '/profile', y: 0 }, 'back to the first page');
  eq(tabTap('/ranks', 0, memory), { kind: 'go', to: '/ranks?view=x', y: 40 }, 'another tab keeps its place');
  eq(tabTap('/friends', 0, memory), { kind: 'go', to: '/friends', y: 0 }, 'a tab never opened');

  const at = (n: number, ov: number, path = '/a'): Entry => ({ n, ov, path });
  const s = { layers: 0, topDirty: false, blocked: false, confirmed: false };
  eq(popPlan(at(2, 1), at(1, 0), { ...s, layers: 1 }), 'close-top', 'Back with a sheet open');
  eq(popPlan(at(3, 2), at(2, 1), { ...s, layers: 2 }), 'close-top', 'Back with two sheets');
  eq(popPlan(at(2, 1), at(1, 0), { ...s, layers: 1, topDirty: true, blocked: true }), 'ask-top', 'Back on a dirty sheet');
  eq(popPlan(at(1, 0, '/b'), at(0, 0), s), 'pass', 'plain Back');
  eq(popPlan(at(1, 0, '/b'), at(0, 0), { ...s, blocked: true }), 'ask-leave', 'Back from a dirty page');
  eq(popPlan(at(0, 0, '/b'), at(1, 0), { ...s, blocked: true }), 'ask-leave', 'Forward from a dirty page');
  eq(popPlan(at(1, 0, '/b'), at(0, 0), { ...s, blocked: true, confirmed: true }), 'pass', 'already said Leave');
  eq(popPlan(at(1, 0), at(0, 0), { ...s, up: '/home' }), 'parent', 'Back on a cold link');
  eq(popPlan(at(1, 0), at(0, 0), { ...s, up: '/home', blocked: true }), 'ask-leave', 'cold link, dirty');
  eq(popPlan(at(1, 0), at(2, 1), s), 'quiet', 'Forward onto a closed sheet');
  return 'shell ok';
}
