/**
 * Proves a queued write runs once and its replay gets the same answer.
 * Needs a running backend: `node tools/checks/idempotency.mjs [api port]` (default 4101).
 */
const API = `http://localhost:${process.argv[2] ?? 4101}/api`;
const { token } = await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'maya@reprush.test', password: 'TestRush@2025' }) })).json();
const call = async (method, path, body, key) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...(key && { 'x-idempotency-key': key }) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
let bad = 0; const check = (ok, label) => { console.log(ok ? 'ok  ' : 'FAIL', label); if (!ok) bad++; };
const k = () => `check-${crypto.randomUUID()}`;

const start = k(), a = await call('POST', '/workouts/sessions', { workoutType: 'Check' }, start), b = await call('POST', '/workouts/sessions', { workoutType: 'Check' }, start);
check(a.body?.id > 0 && a.body.id === b.body?.id, `start replayed gives the same workout (${a.body?.id}, ${b.body?.id})`);

const both = k(), set = { exerciseName: 'Back Squat', setNumber: 1, actualReps: 5, weightKg: 50 }, path = `/workouts/sessions/${a.body.id}/sets`;
const twins = await Promise.all([call('POST', path, set, both), call('POST', path, set, both)]);
check(twins.some((t) => t.status < 300) && twins.every((t) => t.status < 300 || t.body?.code === 'in_progress'), `two at once: ${twins.map((t) => t.status)}`);
check((await call('GET', `/workouts/sessions/${a.body.id}`)).body.sets.length === 1, 'the set is stored once');

const fails = k(), one = await call('DELETE', '/workouts/sets/999999999', undefined, fails), two = await call('DELETE', '/workouts/sets/999999999', undefined, fails);
check(one.status >= 400 && two.status === one.status, `a refused write is refused again, not called done (${one.status}, ${two.status})`);

await call('DELETE', `/workouts/sessions/${a.body.id}`);
process.exit(bad ? 1 : 0);
