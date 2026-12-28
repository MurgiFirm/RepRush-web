/**
 * One named check per rule of the live workout's logic (frontend/src/lib/workout).
 *   node --experimental-strip-types tools/checks/workout-logic.mjs
 */
import assert from 'node:assert/strict';
import * as P from '../../frontend/src/lib/workout/plan.ts';
import * as R from '../../frontend/src/lib/workout/rules.ts';
import * as T from '../../frontend/src/lib/workout/rest.ts';
import * as M from '../../frontend/src/lib/workout/merge.ts';

let failed = 0;
const check = (name, run) => {
  try {
    run();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n     ${e.message.replace(/\n/g, '\n     ')}`);
  }
};

const squat = { id: 'sq', name: 'Squat', primary: ['quads'], equipment: 'barbell', mechanic: 'compound', restSec: 180, repMin: 4, repMax: 6 };
const press = { ...squat, id: 'lp', name: 'Leg press', equipment: 'machine', restSec: 120, repMin: 8, repMax: 12 };
const pullup = { ...squat, id: 'pu', name: 'Pull-up', equipment: 'bodyweight' };
const row = (uid, n, weightKg, targetReps = 5, isWarmup = false) => ({ uid, setNumber: n, isWarmup, targetReps, weightKg });
const card = (lift, uid, sets) => ({ uid, exerciseId: lift.id, name: lift.name, primaryMuscle: 'quads', equipment: lift.equipment, mechanic: lift.mechanic, restSec: lift.restSec, sets, fromHistory: true });
const base = () => ({ title: 'Leg day', editedAt: 10, focus: 'keep', exercises: [card(squat, 'a', [row('a1', 1, 100), row('a2', 2, 105), row('a3', 3, 110)])] });
const set = (uid, n, weightKg = 100, more = {}) => ({ uid, exerciseId: 'sq', exerciseName: 'Squat', setNumber: n, actualReps: 5, weightKg, ...more });
const uids = (c) => c.sets.map((r) => r.uid);
const numbers = (c) => c.sets.map((r) => r.setNumber);
const weights = (c) => c.sets.map((r) => r.weightKg);
const bound = (plan, done) => P.bind(plan, done).cards.map((c) => c.rows.map((r) => r.set?.uid ?? null));

check('self-checks', () => {
  assert.equal(P.__selfcheck(), 'plan ok');
  assert.equal(R.__selfcheck(), 'rules ok');
});

check('ensureUids: by position, stable, keeps what it does not know', () => {
  const raw = { title: 'Push', extra: 1, exercises: [{ name: 'A', mine: true, sets: [{ setNumber: 1 }, { uid: 'keep' }] }] };
  const one = P.ensureUids(raw);
  assert.deepEqual(one, P.ensureUids(structuredClone(raw)));
  assert.equal(one.exercises[0].uid, 'x0');
  assert.deepEqual(uids(one.exercises[0]), ['x0r0', 'keep']);
  assert.equal(one.extra, 1);
  assert.equal(one.exercises[0].mine, true);
  for (const bad of [null, 'x', {}, { exercises: 'no' }]) assert.deepEqual(P.ensureUids(bad).exercises, []);
});

check('ensureUids: a half-numbered plan never gets an id twice', () => {
  const p = P.ensureUids({ exercises: [{ sets: [] }, { uid: 'x0', sets: [{ uid: 'x0r1' }] }, { uid: 'x9', sets: [{ uid: 'x2r1' }, {}] }] });
  const all = p.exercises.flatMap((c) => [c.uid, ...uids(c)]);
  assert.equal(new Set(all).size, all.length);
});

check('moveCard after pinRows: an old set keeps its card (2, 15)', () => {
  const two = P.addCard(base(), squat, 'b', 11);
  const done = [set('srv-1', 1)];
  const moved = P.moveCard(P.pinRows(two, done), 'b', 0, 20);
  assert.deepEqual(bound(moved, done), [[null, null, null], ['srv-1', null, null]]);
});

check('putCardBack after adopt: one row per set', () => {
  const start = base();
  const gone = P.removeCard(start, 'a', [], 20);
  const done = [set('a2', 2, 105)];
  const adopted = P.adopt(gone, P.bind(gone, done).orphans, 21);
  const back = P.putCardBack(adopted, start.exercises[0], 0, 22);
  assert.deepEqual(back.exercises.map((c) => c.uid), ['a']);
  assert.deepEqual(bound(back, done), [[null, 'a2', null]]);
});

check('addCard, moveCard, removeCard: the same lift twice, unknown keys kept', () => {
  const p = P.addCard(base(), squat, 'b', 20);
  assert.equal(p.editedAt, 20);
  assert.equal(p.focus, 'keep');
  assert.deepEqual(p.exercises[1].sets, [1, 2, 3].map((n) => row(`br${n - 1}`, n, null)));
  assert.deepEqual(P.moveCard(p, 'b', 0, 21).exercises.map((c) => c.uid), ['b', 'a']);
  assert.equal(P.moveCard(p, 'a', 0, 21), p);
  assert.equal(P.moveCard(p, 'a', -5, 21), p);
  assert.deepEqual(P.removeCard(p, 'b', [], 22).exercises.map((c) => c.uid), ['a']);
  assert.equal(P.removeCard(p, 'nope', [], 22), p);
});

check('removeCard with ticked rows: they stay, the card goes only with none', () => {
  const p = P.removeCard(base(), 'a', [set('a2', 2, 105)], 20);
  assert.deepEqual(uids(p.exercises[0]), ['a2']);
  assert.deepEqual(numbers(p.exercises[0]), [1]);
  const all = base();
  assert.equal(P.removeCard(all, 'a', [set('a1', 1), set('a2', 2), set('a3', 3)], 20), all);
});

check('addRow copies the last working row; removeRow keeps the last one', () => {
  const p = P.addRow(base(), 'a', 'n', 20);
  assert.deepEqual(p.exercises[0].sets[3], row('n', 4, 110));
  assert.equal(P.addRow(p, 'a', 'n', 21), p);
  let one = base();
  for (const id of ['a1', 'a2', 'a3']) one = P.removeRow(one, 'a', id, 30);
  assert.deepEqual(uids(one.exercises[0]), ['a3']);
  assert.equal(P.removeRow(one, 'a', 'a3', 31), one);
});

check('remove a middle row: the sets below keep their own weights (2)', () => {
  const done = [set('a1', 1, 100), set('a3', 3, 110)];
  const p = P.removeRow(base(), 'a', 'a2', 20);
  assert.deepEqual(numbers(p.exercises[0]), [1, 2]);
  assert.deepEqual(weights(p.exercises[0]), [100, 110]);
  assert.deepEqual(P.bind(p, done).cards[0].rows.map((r) => r.set.weightKg), [100, 110]);
});

check('addWarmup: after the warm-ups, half the weight on a plate step, 12 reps at most', () => {
  let p = P.addWarmup(base(), 'a', 'w1', 20);
  p = P.addWarmup(p, 'a', 'w2', 21);
  assert.deepEqual(uids(p.exercises[0]), ['w1', 'w2', 'a1', 'a2', 'a3']);
  assert.deepEqual(p.exercises[0].sets[1], row('w2', 2, 50, 9, true));
  const odd = { ...base(), exercises: [card(squat, 'a', [row('a1', 1, 47, 10)])] };
  assert.deepEqual(P.addWarmup(odd, 'a', 'w', 20).exercises[0].sets[0], row('w', 1, 22.5, 12, true));
  const blank = { ...base(), exercises: [card(squat, 'a', [row('a1', 1, null)])] };
  assert.equal(P.addWarmup(blank, 'a', 'w', 20).exercises[0].sets[0].weightKg, null);
});

check('setRest: 15 to 600, no change is the same object', () => {
  assert.equal(P.setRest(base(), 'a', 1, 20).exercises[0].restSec, 15);
  assert.equal(P.setRest(base(), 'a', 601, 20).exercises[0].restSec, 600);
  const p = base();
  assert.equal(P.setRest(p, 'a', 180, 20), p);
  assert.equal(P.setRest(p, 'a', NaN, 20), p);
});

check('putRowBack and putCardBack undo, and do nothing twice', () => {
  const start = base();
  const gone = P.removeRow(start, 'a', 'a2', 20);
  const back = P.putRowBack(gone, 'a', start.exercises[0].sets[1], 1, 21);
  assert.deepEqual(back.exercises, start.exercises);
  assert.equal(P.putRowBack(back, 'a', start.exercises[0].sets[1], 1, 22), back);
  const none = P.removeCard(start, 'a', [], 23);
  const again = P.putCardBack(none, start.exercises[0], 0, 24);
  assert.deepEqual(again.exercises, start.exercises);
  assert.equal(P.putCardBack(again, start.exercises[0], 0, 25), again);
});

check('setWarmup: to the end of the warm-ups, or the start of the working rows', () => {
  const p = P.setWarmup(base(), 'a3', true, 20);
  assert.deepEqual(uids(p.exercises[0]), ['a3', 'a1', 'a2']);
  const q = P.setWarmup(p, 'a1', true, 21);
  assert.deepEqual(uids(q.exercises[0]), ['a3', 'a1', 'a2']);
  const r = P.setWarmup(q, 'a3', false, 22);
  assert.deepEqual(uids(r.exercises[0]), ['a1', 'a3', 'a2']);
  assert.equal(P.setWarmup(r, 'a3', false, 23), r);
});

check('swap, no row ticked: the new card takes the old place', () => {
  const p = P.swapCard(P.addCard(base(), pullup, 'z', 11), 'a', press, 'n', [], 20);
  assert.deepEqual(p.exercises.map((c) => c.uid), ['n', 'z']);
  assert.deepEqual(uids(p.exercises[0]), ['nr0', 'nr1', 'nr2']);
  assert.deepEqual(weights(p.exercises[0]), [null, null, null]);
  assert.equal(p.exercises[0].name, 'Leg press');
});

check('swap, one row ticked: it stays, the rest move on (2)', () => {
  const done = [set('a1', 1)];
  const p = P.swapCard(base(), 'a', press, 'n', done, 20);
  assert.deepEqual(p.exercises.map(uids), [['a1'], ['nr0', 'nr1']]);
  assert.deepEqual(numbers(p.exercises[1]), [1, 2]);
  assert.deepEqual(bound(p, done), [['a1'], [null, null]]);
});

check('swap, all rows ticked: the new card gets one row', () => {
  const done = [set('a1', 1), set('a2', 2), set('a3', 3)];
  const p = P.swapCard(base(), 'a', press, 'n', done, 20);
  assert.deepEqual(p.exercises.map(uids), [['a1', 'a2', 'a3'], ['nr0']]);
  assert.deepEqual(p.exercises[1].sets[0], row('nr0', 1, null));
});

check('one lift on two cards: each keeps its own sets (15)', () => {
  const p = P.addCard(base(), squat, 'b', 20);
  assert.deepEqual(bound(p, [set('br0', 1), set('a1', 1)]), [['a1', null, null], ['br0', null, null]]);
});

check('bind: old sets by number, only a name needed (21)', () => {
  const old = { uid: 'srv-7', exerciseName: 'Squat', setNumber: 2, actualReps: 5, weightKg: 100 };
  assert.deepEqual(bound(base(), [old]), [[null, 'srv-7', null]]);
  assert.deepEqual(bound(base(), [old, set('a2', 2)]), [[null, 'a2', null]]);
  assert.deepEqual(P.bind(base(), [old, set('a2', 2)]).orphans, [old]);
  assert.equal(P.bind(base(), [set('gone', 1)]).orphans.length, 1);
});

check('an old set stays on its row when rows move', () => {
  const done = [set('srv-2', 2, 105)];
  const p = P.swapCard(base(), 'a', press, 'n', done, 20);
  assert.deepEqual(bound(p, done), [['srv-2'], [null, null]]);
  assert.deepEqual(P.bind(p, done).orphans, []);
  assert.deepEqual(bound(P.removeCard(base(), 'a', done, 20), done), [['srv-2']]);
});

check('adopt: a set whose card another phone removed is not hidden', () => {
  const removed = P.removeCard(P.addCard(base(), press, 'b', 11), 'a', [], 20);
  const done = [set('a2', 2, 105), set('a1', 1)];
  const p = P.adopt(removed, P.bind(removed, done).orphans, 30);
  assert.deepEqual(p.exercises.map((c) => c.name), ['Leg press', 'Squat']);
  assert.deepEqual(uids(p.exercises[1]), ['a1', 'a2']);
  assert.deepEqual(P.bind(p, done).orphans, []);
  assert.equal(P.adopt(p, done, 31), p);
  const onCard = P.adopt(base(), [set('far', 9, 60, { isWarmup: true })], 30);
  assert.deepEqual(uids(onCard.exercises[0]), ['far', 'a1', 'a2', 'a3']);
});

const bar = card(squat, 'a', []);
const bw = card(pullup, 'p', []);
const tick = (r, c, draft, unit = 'kg') => R.setFrom(r, c, draft && { unit: 'kg', at: 0, ...draft }, unit, R.isBodyweight(c));

check('readNumber: comma or point, spaces, not a number', () => {
  for (const [text, want] of [['82,5', 82.5], ['82.5', 82.5], [' 1 00 ', 100], ['0', 0], ['5.', 5], ['', null], ['.', null], ['5.5.5', null], ['-3', null], ['1e3', null]]) {
    assert.equal(R.readNumber(text), want, JSON.stringify(text));
  }
});

check('setFrom: "82,5", 135 lb read back as 135, a planned 100 kg stays 100', () => {
  const r = row('a1', 1, 100);
  assert.equal(tick(r, bar, { weight: '82,5' }).weightKg, 82.5);
  const lb = tick(r, bar, { weight: '135', unit: 'lb' }, 'lb');
  assert.equal(lb.weightKg, 61.23);
  assert.equal(R.reads(lb, bar, 'lb'), '135 lb × 5');
  assert.equal(tick(r, bar, undefined, 'lb').weightKg, 100);
  assert.equal(tick(r, bar, { reps: '3', unit: 'lb' }, 'lb').weightKg, 100);
  assert.equal(tick(r, bar, { weight: '135', unit: 'lb' }, 'kg').weightKg, 61.23);
  assert.equal(tick(r, bar, { weight: '0' }).weightKg, 0);
  assert.equal(tick(r, bar, undefined).actualReps, 5);
  assert.equal(tick(r, bar, { reps: '8' }).actualReps, 8);
});

check('checkSet: refusals and limits (10, 11)', () => {
  const v = (weight, reps, c = bar, unit = 'kg') => R.checkSet(tick(row('r', 1, null), c, { weight, reps, unit }, unit), c, { weightKg: 100, reps: 5 }, unit);
  for (const reps of ['0', '5.5', '.']) assert.equal(v('100', reps).why, 'Add your reps first.');
  assert.equal(v('', '5').why, 'Add a weight first.');
  assert.equal(v('.', '5').why, 'Add a weight first.');
  assert.deepEqual(v('0', '5'), { ok: true });
  assert.deepEqual(v('', '8', bw), { ok: true });
  assert.equal(v('100', '501').why, '500 reps is the most for one set.');
  assert.equal(v('1001', '5').why, '1,000 kg is the most for one set.');
  assert.equal(v('2205', '5', bar, 'lb').why, '2,204 lb is the most for one set.');
});

check('bodyweight: weight that does not read is refused, not saved as 0', () => {
  const planned = row('r', 1, 20);
  for (const weight of ['.', ',', '2.5.5']) {
    const typed = tick(planned, bw, { weight });
    assert.equal(typed.weightKg, null, weight);
    assert.equal(R.checkSet(typed, bw, null).why, 'Add a weight first.', weight);
  }
  assert.equal(tick(row('r', 1, null), bw, { reps: '8' }).weightKg, 0);
});

check('checkSet: asks about likely typos, never about warm-ups (11, 12)', () => {
  const s = (weightKg, actualReps, more) => ({ uid: 'r', exerciseName: 'Squat', setNumber: 1, weightKg, actualReps, ...more });
  const best = { weightKg: 110, reps: 5 };
  assert.deepEqual(R.checkSet(s(165, 5), bar, best), { ok: true });
  assert.deepEqual(R.checkSet(s(1000, 5), bar, best), { ask: '1,000 kg, really?' });
  assert.deepEqual(R.checkSet(s(400, 5), bar, null), { ok: true });
  assert.deepEqual(R.checkSet(s(401, 5), bar, null), { ask: '401 kg, really?' });
  assert.deepEqual(R.checkSet(s(498.95, 5), bar, best, 'lb'), { ask: '1,100 lb, really?' });
  assert.deepEqual(R.checkSet(s(100, 120), bar, best), { ask: '120 reps, really?' });
  assert.deepEqual(R.checkSet(s(900, 120, { isWarmup: true }), bar, best), { ok: true });
  assert.deepEqual(R.checkSet(s(10, 5), bw, { weightKg: 0, reps: 12 }), { ok: true });
});

check('reads: reps alone, plus weight, or weight by reps (10)', () => {
  assert.equal(R.reads({ actualReps: 8, weightKg: 0 }, bw, 'kg'), '8 reps');
  assert.equal(R.reads({ actualReps: 8, weightKg: 10 }, bw, 'kg'), '+10 kg × 8');
  assert.equal(R.reads({ actualReps: 5, weightKg: 100 }, bar, 'kg'), '100 kg × 5');
});

check('finishState: nothing, unticked, ready (8, 9)', () => {
  const cards = (done) => P.bind(base(), done).cards;
  const d = (o) => ({ unit: 'kg', at: 0, ...o });
  assert.deepEqual(R.finishState(cards([]), {}), { kind: 'nothing' });
  assert.deepEqual(R.finishState(cards([set('a1', 1)]), {}), { kind: 'ready' });
  assert.deepEqual(R.finishState(cards([set('a1', 1)]), { a1: d({ reps: '9' }), a2: d({ reps: '0' }), a3: d({ weight: '' }) }), { kind: 'ready' });
  const typed = R.finishState(cards([set('a1', 1)]), { a2: d({ reps: '4' }), a3: d({ weight: '900' }) });
  assert.equal(typed.kind, 'unticked');
  assert.deepEqual(typed.rows.map((r) => r.row.uid), ['a2', 'a3']);
  assert.equal(R.finishState(cards([]), { a2: d({ reps: '4' }) }).kind, 'unticked');
});

check('isStale, finishTime (7)', () => {
  const h = 3_600_000;
  assert.equal(R.isStale(0, null, 3 * h), false);
  assert.equal(R.isStale(0, null, 3 * h + 1), true);
  assert.equal(R.isStale(0, 2 * h, 5 * h), false);
  assert.equal(R.finishTime(5, null), 5);
  assert.equal(R.finishTime(5, 9), 9);
});

const at = 1_800_000_000_000;
const rest = { startedAt: at, endsAt: at + 90_000, totalSec: 90, sessionId: 1, row: 'a1' };

check('restLeft: whole seconds inside 0 to total; clock an hour back and ahead (22, 23)', () => {
  assert.equal(T.restLeft(rest, at), 90);
  assert.equal(T.restLeft(rest, at + 3_500), 87);
  assert.equal(T.restLeft(rest, at + 90_000), 0);
  assert.equal(T.restLeft(rest, at - 3_600_000), 90);
  assert.equal(T.restLeft(rest, at + 3_600_000), 0);
});

check('clockJump and shift: the rest carries on where it was (23)', () => {
  assert.equal(T.clockJump(at, at + 1000, 0, 1000), 0);
  assert.equal(T.clockJump(at, at + 5999, 0, 1000), 0);
  for (const move of [-3_600_000, 3_600_000]) {
    const jump = T.clockJump(at + 30_000, at + 31_000 + move, 0, 1000);
    assert.equal(jump, move);
    assert.equal(T.restLeft(T.shift(rest, jump), at + 31_000 + move), 59);
  }
});

check('mergeRemote: the later plan wins; drafts follow their rows (5)', () => {
  const draft = { unit: 'kg', at: 1, reps: '5' };
  const copy = { v: 1, sessionId: 1, plan: base(), drafts: { a1: draft, a2: draft }, focus: { row: 'a2', field: 'reps' }, notes: 'n', notesAt: 0, tab: '', at: 0 };
  for (const editedAt of [9, 10]) assert.equal(M.mergeRemote(copy, { ...base(), editedAt }, 50).copy, copy);
  const remote = P.removeRow(base(), 'a', 'a2', 40);
  const got = M.mergeRemote(copy, remote, 50);
  assert.equal(got.changed, true);
  assert.equal(got.copy.plan, remote);
  assert.deepEqual(Object.keys(got.copy.drafts), ['a1']);
  assert.equal(got.copy.focus, null);
  assert.equal(got.copy.notes, 'n');
  assert.equal(M.mergeRemote(copy, null, 50).changed, false);
});

check('nextEdit and sameNumber (5)', () => {
  assert.equal(M.nextEdit(undefined, 100), 100);
  assert.equal(M.nextEdit(100, 100), 101);
  assert.equal(M.nextEdit(100, 50), 101);
  assert.equal(M.sameNumber(61.23, 61.23), true);
  assert.equal(M.sameNumber(100, 100.01), false);
  assert.equal(M.sameNumber(null, undefined), true);
  assert.equal(M.sameNumber(null, 0), false);
});

console.log(failed ? `${failed} FAILED` : 'ALL OK');
process.exitCode = failed ? 1 : 0;
