/**
 * Whose phone storage this is.
 *
 * Every private thing kept on the phone (the unsent queue, cached workouts,
 * drafts, last answers) is stored under `<name>:<account id>`, so the next person
 * to log in here cannot see it and, worse, cannot send it as their own.
 *
 * Load-bearing: the account is not the same as the login. When a login expires
 * the token goes but the account stays, so a workout keeps saving under its
 * owner. Only `leaveAccount` or someone else logging in changes it. Nothing is
 * sent unless the token belongs to the account (`canSend`).
 */
const TOKEN = 'reprush_token';
const ACCOUNT = 'reprush_account_v1';
/** Kept through a log out while something is unsent. A squad adding workout state adds its name here. */
const WORKOUT_KEYS = [
  'reprush_outbox_v1', 'reprush_session_cache_v1', 'reprush_id_map_v1', 'reprush_active_session_v1',
  'reprush_rest_v1',
];
/** The same, for things stored one name each: waiting writes, refused writes, live workout copies. */
const WORKOUT_PREFIXES = ['reprush_op_v2/', 'reprush_refused_v1/', 'reprush_working_copy_v1/'];
/** Names that older versions stored without an account. The first five can hold an unsent workout. */
const OLD_KEYS = [...WORKOUT_KEYS, 'reprush_user_v1', 'reprush_calc_history_v1', 'reprush_tracker_settings_v1'];
/** Old copies of server answers: nobody can say whose they are, and they load again. */
const OLD_CACHES = ['reprush_home_v1', 'reprush_profile_v1', 'reprush_ranks_v1'];
const UNCLAIMED = 'unclaimed';

export const STORAGE_FULL = 'reprush:storage-full';
export const NEEDS_LOGIN = 'reprush:needs-login';

// ─── Raw storage ─────────────────────────────────────────────────────────────

/** What would not fit on the phone, or may not be stored at all. Gone when the app closes, so we warn. */
const memory = new Map<string, string>();
const box = (): Storage | null => {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
};
const tell = (event: string) => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(event)); };

function get(key: string): string | null {
  const held = memory.get(key);
  if (held !== undefined) return held;
  try { return box()?.getItem(key) ?? null; } catch { return null; }
}
function put(key: string, value: string): boolean {
  try {
    const b = box();
    if (!b) throw new Error('no storage');
    b.setItem(key, value);
    memory.delete(key);
    return true;
  } catch {
    if (typeof window !== 'undefined') memory.set(key, value);
    tell(STORAGE_FULL);
    return false;
  }
}
function drop(key: string) {
  memory.delete(key);
  try { box()?.removeItem(key); } catch { /* storage is blocked, so there is nothing to remove */ }
}
function names(): string[] {
  const b = box();
  const out = new Set(memory.keys());
  try { for (let i = 0; b && i < b.length; i++) out.add(b.key(i) as string); } catch { /* blocked */ }
  return Array.from(out);
}

// ─── Who ─────────────────────────────────────────────────────────────────────

/** The account id inside a RepRush token. Not a security check: the server does that. */
function idIn(token: string | null): string | null {
  try {
    const body = JSON.parse(atob((token as string).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return body.sub == null ? null : String(body.sub);
  } catch { return null; }
}

/** `undefined` until first asked. Held in memory so another tab logging in cannot change it under this one. */
let pinned: string | null | undefined;

export const getToken = (): string | null => get(TOKEN);

/** The account this page belongs to, or null when nobody has logged in. */
export function account(): string | null {
  if (typeof window === 'undefined') return null;
  if (pinned === undefined) {
    const signedIn = idIn(getToken());
    pinned = signedIn ?? get(ACCOUNT);
    if (pinned) put(ACCOUNT, pinned);
    // Older versions kept one un-named copy. With a live login it is that
    // person's: the old app would have sent it as them. Without one we cannot
    // know, so it waits until somebody says it is theirs.
    for (const name of OLD_KEYS) move(name, `${name}:${signedIn ?? UNCLAIMED}`);
    OLD_CACHES.forEach(drop);
    window.addEventListener('storage', (e) => {
      if (e.key === ACCOUNT && e.newValue !== pinned) window.location.reload();
    });
  }
  return pinned;
}

/** May this page send queued writes right now? */
export const canSend = (): boolean => account() !== null && idIn(getToken()) === account();

/** Call after a wait: `const same = sameAccount(); await …; if (!same()) stop`. */
export function sameAccount(): () => boolean {
  const who = account();
  return () => who !== null && account() === who;
}

/** The storage name for one account's private thing. Null when nobody is logged in. */
export const accountKey = (name: string): string | null => (account() ? `${name}:${account()}` : null);

/** After every way of logging in. A different person's leftovers are tidied first. */
export function setToken(token: string) {
  const before = account();
  const next = idIn(token);
  if (before && before !== next) { tidy(before); dropSavedAnswers(); }
  pinned = next;
  if (next) put(ACCOUNT, next); else drop(ACCOUNT);
  put(TOKEN, token);
}

/** The login ran out. The account, its queue and any running workout stay. */
export function expireToken() {
  account();
  drop(TOKEN);
  tell(NEEDS_LOGIN);
}

/** Log out, or account deleted (`everything`). An unsent workout stays for its owner unless `everything`. */
export function leaveAccount(everything = false) {
  const who = account();
  drop(TOKEN);
  drop(ACCOUNT);
  if (who) tidy(who, everything);
  pinned = null;
  dropSavedAnswers();
}

function tidy(id: string, everything = false) {
  const mine = names().filter((k) => k.endsWith(`:${id}`)).map((k) => k.slice(0, -id.length - 1));
  const isWork = (name: string) => WORKOUT_KEYS.includes(name) || WORKOUT_PREFIXES.some((p) => name.startsWith(p));
  const isWrite = (name: string) => WORKOUT_PREFIXES.slice(0, 2).some((p) => name.startsWith(p));
  // The old one-array queue counts until `offline/core.ts` has split it. A list that cannot be read is kept too.
  const old = get(`${WORKOUT_KEYS[0]}:${id}`);
  const unsent = mine.some(isWrite) || (old !== null && old !== '[]');
  const keep = !everything && (unsent || mine.includes(WORKOUT_KEYS[3]));
  for (const name of mine) if (!keep || !isWork(name)) drop(`${name}:${id}`);
}

/** The service worker files answers by URL, not by person, so they go whenever the person changes. */
function dropSavedAnswers() {
  if (typeof caches !== 'undefined') void caches.delete('reprush-api').catch(() => undefined);
}

// ─── Private storage ─────────────────────────────────────────────────────────

export function readMine<T>(name: string, fallback: T): T {
  const key = accountKey(name);
  if (!key) return fallback;
  try { const raw = get(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
/** False when it is only in memory (phone full, or storage blocked); `STORAGE_FULL` has fired. */
export function writeMine(name: string, value: unknown): boolean {
  const key = accountKey(name);
  if (!key) { console.error('[account] nobody is logged in, not saved:', name); return false; }
  return put(key, JSON.stringify(value));
}
export function dropMine(name: string) { const key = accountKey(name); if (key) drop(key); }
/** What this account has stored under names that start with `prefix`, with the prefix cut off. In no order. */
export function namesMine(prefix: string): string[] {
  const end = accountKey('');
  if (!end) return [];
  return names().filter((k) => k.startsWith(prefix) && k.endsWith(end)).map((k) => k.slice(prefix.length, -end.length));
}

// ─── What an older version left behind ───────────────────────────────────────

/** Add an old copy to a new one. Lists join, first come first; records keep the newer value. */
function join(now: string | null, old: string): string {
  if (!now) return old;
  try {
    const a = JSON.parse(now), b = JSON.parse(old);
    if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify([...a, ...b.filter((x) => !a.some((y) => y.id && y.id === x.id))]);
    return JSON.stringify({ ...b, ...a });
  } catch { return now; }
}
function move(from: string, to: string) {
  const old = get(from);
  if (old === null) return;
  const both = join(get(to), old);
  const b = box();
  try { b?.setItem(to, both); drop(from); } catch {
    // Too full for two copies: let go of the old one first, and put it back if that did not help.
    drop(from);
    try { b?.setItem(to, both); } catch { put(from, old); }
  }
}

/** An unsent workout whose owner we do not know, for "Is this yours?". Null when there is none. */
export function unclaimedWork(): { title: string | null; sets: number } | null {
  if (!account()) return null;
  try {
    const ops = JSON.parse(get(`${WORKOUT_KEYS[0]}:${UNCLAIMED}`) || '[]') as { kind: string; workoutType?: string }[];
    if (!ops.length || readMine('reprush_not_mine_v1', false)) return null;
    return { title: ops.find((o) => o.kind === 'startSession')?.workoutType ?? null, sets: ops.filter((o) => o.kind === 'logSet').length };
  } catch { return null; }
}
/** "Yes" moves it into this account. "No" leaves it for whoever logs in next and does not ask here again. */
export function answerUnclaimed(mine: boolean) {
  const who = account();
  if (!who) return;
  if (mine) for (const name of OLD_KEYS) move(`${name}:${UNCLAIMED}`, `${name}:${who}`);
  else writeMine('reprush_not_mine_v1', true);
}
