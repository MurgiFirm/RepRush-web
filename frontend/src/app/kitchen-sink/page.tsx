'use client';
/**
 * The kit on one page, in every skin. A dev surface, linked from nowhere.
 * The old look's sheet is at /kitchen-sink/old.
 *
 * Load-bearing: this file is never edited again. Each part of the kit fills its
 * own section in components/kit/demo. `?only=game` shows one section.
 */
import { useEffect, useState } from 'react';
import { SKINS } from '@/lib/skins';
import { useTheme } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import { DemoBase } from '@/components/kit/demo/base';
import { DemoControls } from '@/components/kit/demo/controls';
import { DemoShell } from '@/components/kit/demo/shell';
import { DemoGame } from '@/components/kit/demo/game';

const SECTIONS = { base: DemoBase, controls: DemoControls, shell: DemoShell, game: DemoGame };
const CHOICES = [...SKINS.map((s) => ({ id: s.id, name: s.name })), { id: 'auto', name: 'Match my phone' }];

export default function KitchenSink() {
  const { themeId, setThemeId } = useTheme();
  const [only, setOnly] = useState<string | null>(null);
  const [less, setLess] = useState(false);

  useEffect(() => setOnly(new URLSearchParams(window.location.search).get('only')), []);

  const toggleLess = () => {
    document.documentElement.dataset.less = less ? '' : '1';
    window.dispatchEvent(new Event('reprush:prefs'));
    setLess(!less);
  };

  const chip = (on: boolean) =>
    cn('min-h-11 rounded-full border-2 px-3.5 t-s font-bold', on ? 'border-fg bg-fg text-page' : 'border-line');

  return (
    <main className="kit min-h-screen">
      <div className="mx-auto flex max-w-[480px] flex-col gap-5 px-5 py-6">
        <h1 className="t-d1">Kit</h1>
        <div className="flex flex-wrap gap-2">
          {CHOICES.map((c) => (
            <button key={c.id} type="button" aria-pressed={themeId === c.id} onClick={() => setThemeId(c.id)} className={chip(themeId === c.id)}>
              {c.name}
            </button>
          ))}
          <button type="button" aria-pressed={less} onClick={toggleLess} className={chip(less)}>
            Less motion
          </button>
        </div>
        {Object.entries(SECTIONS).map(([name, Section]) =>
          only && only !== name ? null : <Section key={name} />,
        )}
      </div>
    </main>
  );
}
