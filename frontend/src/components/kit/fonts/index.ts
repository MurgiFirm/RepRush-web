/**
 * Dela Gothic One and Zen Kaku Gothic New, Latin subsets, self-hosted (OFL.txt).
 *
 * Why local: no font request at run time, and the app opens offline.
 * Load-bearing: Zen Kaku has no `tnum` and its digits differ in width (about
 * 0.40 to 0.51 em), so a ticking number set in it wobbles. Dela has `tnum`.
 */
import localFont from 'next/font/local';

export const dela = localFont({ src: './dela.woff2', weight: '400', variable: '--font-dela', display: 'swap' });

export const zen = localFont({
  src: [
    { path: './zen-500.woff2', weight: '500' },
    { path: './zen-700.woff2', weight: '700' },
    { path: './zen-900.woff2', weight: '900' },
  ],
  variable: '--font-zen',
  display: 'swap',
});
