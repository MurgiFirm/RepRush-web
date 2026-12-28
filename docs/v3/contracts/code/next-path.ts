/**
 * Where a login lands, and the shared link somebody came for.
 *
 * A link such as /routine/ABC has to survive log in, sign up, a trip to Google and all of
 * setup, so it is kept on the phone and not in the address. It is also the one value here
 * that a stranger can write, so everything goes through `safeNext`, in and out: without it
 * `/login?next=https://evil.example` sends a person who just typed a password to that site.
 */
import { setupHref } from './setup';

const NEXT = 'reprush_next';
const EMAIL = 'reprush_email';
const KEEP_MS = 24 * 60 * 60 * 1000;
/** Doors and setup itself. Landing on one of these after a login goes round in circles. */
const NOT_A_PLACE = ['/login', '/sign-in', '/sign-up', '/sso-callback', '/welcome', '/invite', '/onboarding', '/api'];

const CONTROL = /[\u0000-\u001f\u007f]/;

/** A path on this site, or null. Never an address on another one, also not after decoding. */
export function safeNext(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 512 || /\s/.test(raw)) return null;
  const fine = (p: string) => /^\/(?!\/)/.test(p) && !p.includes('\\') && !CONTROL.test(p);
  if (!fine(raw)) return null;
  try {
    const url = new URL(raw, 'https://same.invalid');
    if (url.origin !== 'https://same.invalid' || !fine(decodeURIComponent(url.pathname))) return null;
    const path = url.pathname;
    if (path === '/' || NOT_A_PLACE.some((p) => path === p || path.startsWith(`${p}/`))) return null;
    return path + url.search + url.hash;
  } catch {
    return null; // a lone "%" and the like
  }
}

/** Private browsing can refuse storage. Then the link lasts as long as the page, which covers everything but Google. */
let held: { path: string; at: number } | null = null;

/** Keep a link for after the login. A bad or missing one changes nothing, so it cannot wipe a good one. */
export function rememberNext(raw: unknown) {
  const path = safeNext(raw);
  if (!path) return;
  held = { path, at: Date.now() };
  try { window.localStorage.setItem(NEXT, JSON.stringify(held)); } catch { /* `held` has it */ }
}

/** The kept link, once. The second call gives null, so ask only when you are about to go there. */
export function takeNext(): string | null {
  let kept = held;
  held = null;
  try {
    kept = JSON.parse(window.localStorage.getItem(NEXT) || 'null') ?? kept;
    window.localStorage.removeItem(NEXT);
  } catch { /* `kept` is what we have */ }
  return kept && Date.now() - kept.at < KEEP_MS ? safeNext(kept.path) : null;
}

/** A link to a door that remembers where the person was. For public pages (squad E). */
export function joinHref(path: string, door: 'sign-up' | 'login' = 'sign-up'): string {
  const next = safeNext(path);
  return next ? `/${door}?next=${encodeURIComponent(next)}` : `/${door}`;
}

/** The only place that decides where a logged-in person goes. The kept link stays put while setup is owed. */
export function landing(user: { id: number; role?: string }): string {
  return setupHref(user.id) ?? takeNext() ?? (user.role === 'admin' ? '/admin' : '/home');
}

/** Take a typed email to the next page. Not in the address: that ends up in history and logs. */
export function carryEmail(email: string) {
  try { window.sessionStorage.setItem(EMAIL, email.trim()); } catch { /* they type it again */ }
}
export function takeEmail(): string {
  try {
    const email = window.sessionStorage.getItem(EMAIL) ?? '';
    window.sessionStorage.removeItem(EMAIL);
    return email;
  } catch { return ''; }
}

export const __selfcheck = () => {
  const same = ['/routine/ABC123', '/u/sam?x=1#a', '/home', '/u/%E0%A6%87%E0%A6%B6%E0%A6%BF'];
  const no = ['https://evil.example', '//evil.example', '/\\evil.example', '/%5Cevil.example', '/%2F%2Fevil.example',
    '/x/../..//evil.example', 'javascript:alert(1)', '/login?next=/home', '/welcome', '/a b', '/%', '/', '', null, undefined, 7];
  for (const p of same) if (safeNext(p) !== p) throw new Error(`next-path: ${p} should pass`);
  for (const p of no) if (safeNext(p) !== null) throw new Error(`next-path: ${String(p)} should be refused, got ${safeNext(p)}`);
  if (joinHref('/routine/A') !== '/sign-up?next=%2Froutine%2FA' || joinHref('//x', 'login') !== '/login')
    throw new Error('next-path: joinHref');
  return 'next-path ok';
};
__selfcheck();
