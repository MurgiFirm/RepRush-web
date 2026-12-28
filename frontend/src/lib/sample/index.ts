/**
 * Stand-ins for answers the server cannot give yet.
 *
 * The frontend is finished before the backend, so `lib/api/<feature>.ts` returns
 * `sample(…)` where an endpoint is missing, marked `// SAMPLE: <method and path>`.
 * Load-bearing: a screen never imports from this folder. When the real endpoint
 * lands, one line in `lib/api` changes and no screen does.
 * Never use it for a workout, a set or a bodyweight: those are real and go through `lib/offline`.
 */

/**
 * Answers like a request would, after `ms`, with a copy nobody else can change.
 * To see the other states, set `localStorage['reprush.sample']` to `fail` (rejects) or `empty` (lists come back empty).
 */
export async function sample<T>(value: T, ms = 300): Promise<{ data: T }> {
  await new Promise((r) => setTimeout(r, ms));
  let mode: string | null = null;
  try { mode = window.localStorage.getItem('reprush.sample'); } catch { /* storage switched off */ }
  if (mode === 'fail') throw new Error('sample: asked to fail');
  if (mode === 'empty' && Array.isArray(value)) return { data: [] as unknown as T };
  return { data: structuredClone(value) };
}
