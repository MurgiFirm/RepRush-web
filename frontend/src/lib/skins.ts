/**
 * The v3 themes: which skin a stored choice means, and putting it on the page.
 *
 * Why it exists beside `themes.ts`: the kit is coloured by `data-skin` and
 * kit.css, while old screens still need `applyTheme` until Phase 4, so
 * `applySkin` does both.
 *
 * Load-bearing: the boot script in theme-context.tsx repeats `skinOf`'s rule to
 * paint before React runs. Change one, change the other.
 */
import { applyTheme } from './themes';

const skin = (id: string, name: string, note: string, page: string, surface: string, rush: string, free = false) => ({
  id, name, note, free, light: id === 'chalk', swatch: { page, surface, rush },
});

/** `page`, `surface` and `rush` repeat kit.css, for drawing a skin that is not on. */
export const SKINS = [
  skin('ink', 'Ink', 'Dark. The default.', '#17151C', '#221F29', '#FF3B5C', true),
  skin('chalk', 'Chalk', 'Light, for sunny gyms.', '#F7F3EA', '#FFFFFF', '#FF3B5C', true),
  skin('iron', 'Iron', 'Bare metal.', '#1D2328', '#283037', '#F7F3EA'),
  skin('ember', 'Ember', 'Glows when you do.', '#21120C', '#301A11', '#FF8A1F'),
  skin('pool', 'Pool', 'Cool down.', '#08262E', '#0E343F', '#96E3FA'),
  skin('matcha', 'Matcha', 'Green, not from envy.', '#19230F', '#243117', '#C9E265'),
  skin('night-gym', 'Night Gym', 'One light on.', '#0D0C11', '#18151F', '#FF9F43'),
];

const systemLight = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches;

/**
 * `id` is the choice to keep, `skin` what to paint. They differ only for `auto`.
 * Anything unknown, including every old theme name, is Ink.
 */
export function skinOf(stored: string | null | undefined): { id: string; skin: string; light: boolean } {
  if (stored === 'auto') {
    const light = systemLight();
    return { id: 'auto', skin: light ? 'chalk' : 'ink', light };
  }
  const found = SKINS.find((s) => s.id === stored) ?? SKINS[0];
  return { id: found.id, skin: found.id, light: found.light };
}

export function applySkin(id: string): void {
  const s = skinOf(id);
  const root = document.documentElement;
  root.dataset.skin = s.skin;
  root.classList.toggle('light', s.light);
  const page = SKINS.find((x) => x.id === s.skin)!.swatch.page;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', page));
  applyTheme(s.light ? 'light' : 'dark');
}

export function __selfcheck(): string {
  const cases: [string | null, string, boolean][] = [
    [null, 'ink', false], ['dark', 'ink', false], ['light', 'ink', false],
    ['winter', 'ink', false], ['pool', 'pool', false],
  ];
  for (const [stored, want, light] of cases) {
    const got = skinOf(stored);
    if (got.id !== want || got.skin !== want || got.light !== light)
      throw new Error(`skins: "${stored}" gave ${got.skin}, wanted ${want}`);
  }
  return 'skins ok';
}
