'use client';
/**
 * One-tap sign-in for the seeded local accounts.
 *
 * Typing `test@reprush.test` / a password into the form on every reload is the
 * friction this removes: a tap signs in as that account and lands on the same
 * screen the real form would.
 *
 * **It cannot reach production.** Two independent gates:
 *
 *  1. `process.env.NODE_ENV === 'development'` — Next inlines that literal at
 *     build time, so a production build drops both this component's body and
 *     the account list, credentials included (see `ACCOUNTS` below for the
 *     subtlety there, which bit once already).
 *  2. `NEXT_PUBLIC_DEV_ACCOUNTS` is unset on the Pi, so even a mis-built
 *     bundle has nothing to render.
 *
 * The accounts live in the env var rather than in this file because the
 * alternative is test passwords in git, and `backend/src/seed/dev-seed.ts`
 * writes the matching rows.
 *
 * Format — comma between accounts, colon inside one:
 *
 *     NEXT_PUBLIC_DEV_ACCOUNTS=Loaded:test@reprush.test:TestRush@2025,Admin:a@b.c:pw
 *
 * A password containing a comma or colon is not supported; the seeder does not
 * generate one. If you need it, base64 the var instead of escaping it.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Pressable } from '@/components/glass';

interface DevAccount {
  label: string;
  email: string;
  password: string;
}

/**
 * A malformed entry is skipped rather than thrown — a typo in a dev env var
 * should not blank the login screen.
 */
function parseAccounts(raw: string): DevAccount[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [label, email, ...rest] = entry.split(':');
      return { label: label?.trim(), email: email?.trim(), password: rest.join(':') };
    })
    .filter((a): a is DevAccount => !!(a.label && a.email && a.password));
}

/**
 * The `NODE_ENV` test has to wrap the *read*, not just the render.
 *
 * Next inlines `process.env.NEXT_PUBLIC_*` as a string literal at build time,
 * so parsing it at module scope put the test passwords in the production
 * bundle verbatim — the component was dead-stripped, the credentials were not.
 * Behind a statically-false branch the minifier drops the literal with it,
 * which `grep -r TestRush .next/` confirms.
 */
const ACCOUNTS: DevAccount[] =
  process.env.NODE_ENV === 'development'
    ? parseAccounts(process.env.NEXT_PUBLIC_DEV_ACCOUNTS ?? '')
    : [];

export function DevLogin() {
  const { login } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (process.env.NODE_ENV !== 'development' || ACCOUNTS.length === 0) return null;

  const signIn = async (account: DevAccount) => {
    setBusy(account.email);
    setError('');
    try {
      const me = await login(account.email, account.password);
      router.replace(me.role === 'admin' ? '/admin' : '/home');
    } catch (err: unknown) {
      // Named failure, because the likeliest cause is "the seeder has not run
      // in this database yet" and a silent no-op sends you password-hunting.
      setError(
        `${account.email} failed — run \`npm run seed:dev\` in backend/ if the account does not exist yet.`,
      );
      setBusy(null);
    }
  };

  return (
    <div className="mt-8 rounded-panel border border-dashed border-border p-3">
      <p className="type-eyebrow mb-2 text-center text-ink-faint">Dev sign-in</p>
      <div className="flex flex-wrap justify-center gap-2">
        {ACCOUNTS.map((account) => (
          <Pressable
            as="button"
            key={account.email}
            onClick={() => signIn(account)}
            disabled={busy !== null}
            feel="tick"
            className="glass type-label rounded-capsule px-3 py-2 text-ink"
            title={account.email}
          >
            {busy === account.email ? 'Signing in…' : account.label}
          </Pressable>
        ))}
      </div>
      {error && <p className="type-caption mt-2 text-center text-destructive">{error}</p>}
    </div>
  );
}
