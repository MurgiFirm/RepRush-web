'use client';
/**
 * The chosen theme, kept on this phone under `reprush.theme`.
 *
 * Why not on the account: it must be known before the first paint.
 * Load-bearing: the stored value is the choice (`auto` included), not the skin
 * it paints.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SKINS, applySkin, skinOf } from './skins';

const STORAGE_KEY = 'reprush.theme';

interface ThemeCtx {
  themeId: string;
  setThemeId: (id: string) => void;
}

const Ctx = createContext<ThemeCtx>({ themeId: 'ink', setThemeId: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // null until storage has been read: applying a default first would undo what
  // the boot script already painted.
  const [themeId, setId] = useState<string | null>(null);
  // Next rewrites the theme-color tag as screens change, so it is set again.
  const pathname = usePathname();

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked: Ink */
    }
    setId(skinOf(stored).id);
  }, []);

  useEffect(() => {
    if (themeId) applySkin(themeId);
  }, [themeId, pathname]);

  useEffect(() => {
    if (themeId !== 'auto') return;
    const phone = window.matchMedia('(prefers-color-scheme: light)');
    const follow = () => applySkin('auto');
    phone.addEventListener('change', follow);
    return () => phone.removeEventListener('change', follow);
  }, [themeId]);

  const setThemeId = useCallback((id: string) => {
    const next = skinOf(id).id;
    setId(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the theme just won't persist */
    }
  }, []);

  return <Ctx.Provider value={{ themeId: themeId ?? 'ink', setThemeId }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

/**
 * Runs before first paint, so no theme ever flashes. Inlined into <head>, so it
 * can import nothing; it repeats `skinOf`. `data-theme` and `data-mode` are the
 * old screens' attributes.
 */
export const themeBootScript = `(function(){try{
var s=null;try{s=localStorage.getItem('${STORAGE_KEY}')}catch(e){}
var k=s==='auto'?(matchMedia('(prefers-color-scheme: light)').matches?'chalk':'ink'):
(${JSON.stringify(SKINS.map((s) => s.id))}.indexOf(s)>-1?s:'ink');
var l=k==='chalk',m=l?'light':'dark',d=document.documentElement;
d.dataset.skin=k;d.classList.toggle('light',l);d.dataset.mode=m;d.dataset.theme=m;d.style.colorScheme=m;
}catch(e){}})();`;
