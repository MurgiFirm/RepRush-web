'use client';
/**
 * The kit's once-per-app setup, mounted in the root layout.
 *
 * Keeps framer-motion and the `calm` class on <html> in step with "less motion"
 * (the phone's setting or the person's), and hosts the things drawn over every
 * page.
 *
 * Load-bearing: the empty touchstart listener is what makes iPhones show
 * `:active`, and so the whole press effect.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { lessMotion } from './base/motion';
import { Overlays } from './shell';

export function KitBoot({ children }: { children: ReactNode }) {
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    const read = () => {
      const on = lessMotion();
      setCalm(on);
      document.documentElement.classList.toggle('calm', on);
    };
    const touch = () => {};
    const phone = window.matchMedia('(prefers-reduced-motion: reduce)');
    read();
    phone.addEventListener('change', read);
    window.addEventListener('reprush:prefs', read);
    window.addEventListener('storage', read);
    document.addEventListener('touchstart', touch, { passive: true });
    return () => {
      phone.removeEventListener('change', read);
      window.removeEventListener('reprush:prefs', read);
      window.removeEventListener('storage', read);
      document.removeEventListener('touchstart', touch);
    };
  }, []);

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'never'}>
      {children}
      <Overlays />
    </MotionConfig>
  );
}
