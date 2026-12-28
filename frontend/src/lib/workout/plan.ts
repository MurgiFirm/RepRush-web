/**
 * Every change to the plan of a running workout, and which ticked set sits on
 * which row.
 *
 * Pure: time and new ids come in as arguments, so the same call gives the same
 * answer on every phone and in a check. An edit that changes nothing returns
 * the object it was given, so a caller can skip the write with `===`.
 *
 * `editedAt` is `now`, except that it never goes backwards: after the phone's
 * clock is turned back an edit must still beat the plan it was made on.
 *
 * ponytail: the server has no set ids yet (B2 is parked), so a set ticked on
 * another phone arrives as `srv-<id>` and is matched by its number. `pinRows`
 * turns that match into identity; call it before any edit, moving a card
 * included.
 */
import type { DoneSet, Lift, LivePlan, PlanCard, PlanRow } from './types';

/** contracts/workout.md, "Limits". */
const MAX_CARDS = 60;
const MAX_ROWS = 50;

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A plan from anywhere (server, cache, old page) with an id on every card and row. */
export function ensureUids(plan: unknown): LivePlan {
  const p: Record<string, any> = isObject(plan) ? plan : {};
  const cards = Array.isArray(p.exercises) ? p.exercises.filter(isObject) : [];
  const rowsOf = (c: Record<string, any>) => (Array.isArray(c.sets) ? c.sets.filter(isObject) : []);
  // A half-numbered plan must not be given an id it already uses.
  const taken = new Set(cards.flatMap((c) => [c.uid, ...rowsOf(c).map((r) => r.uid)]).filter(Boolean));
  const free = (id: string): string => (taken.has(id) ? free(`${id}_`) : (taken.add(id), id));
  return {
    ...p,
    title: typeof p.title === 'string' ? p.title : '',
    editedAt: typeof p.editedAt === 'number' ? p.editedAt : 0,
    exercises: cards.map((c, i) => ({
      ...c,
      uid: c.uid || free(`x${i}`),
      sets: rowsOf(c).map((r, j) => ({ ...r, uid: r.uid || free(`x${i}r${j}`) })),
    })) as PlanCard[],
  };
}

/** The one way an edit leaves this file: renumbered and stamped. */
function edited(plan: LivePlan, cards: PlanCard[], now: number): LivePlan {
  return {
    ...plan,
    editedAt: Math.max(now, (plan.editedAt ?? 0) + 1),
    exercises: cards.map((c) =>
      c.sets.every((r, i) => r.setNumber === i + 1)
        ? c
        : { ...c, sets: c.sets.map((r, i) => ({ ...r, setNumber: i + 1 })) },
    ),
  };
}

/** Replace one card's rows. `change` returns the same array to mean "nothing". */
function withRows(plan: LivePlan, cardUid: string, now: number, change: (rows: PlanRow[]) => PlanRow[]): LivePlan {
  const card = plan.exercises.find((c) => c.uid === cardUid);
  if (!card) return plan;
  const sets = change(card.sets);
  if (sets === card.sets) return plan;
  return edited(plan, plan.exercises.map((c) => (c === card ? { ...c, sets } : c)), now);
}

const hasRow = (plan: LivePlan, rowUid: string) => plan.exercises.some((c) => c.sets.some((r) => r.uid === rowUid));
const insert = <T>(list: T[], at: number, item: T) => [...list.slice(0, at), item, ...list.slice(at)];
/** Where the warm-ups end. */
const warmupEnd = (rows: PlanRow[]) => rows.reduce((end, r, i) => (r.isWarmup ? i + 1 : end), 0);

const cardFor = (lift: Lift, uid: string, sets: PlanRow[]): PlanCard => ({
  uid,
  exerciseId: lift.id,
  name: lift.name,
  primaryMuscle: lift.primary[0] ?? '',
  equipment: lift.equipment,
  mechanic: lift.mechanic,
  restSec: lift.restSec,
  sets,
  fromHistory: false,
});

/** Three rows at the middle of the lift's rep range, no weight. The same lift twice is fine. */
export function addCard(plan: LivePlan, lift: Lift, uid: string, now: number): LivePlan {
  if (plan.exercises.length >= MAX_CARDS || plan.exercises.some((c) => c.uid === uid)) return plan;
  const targetReps = Math.round((lift.repMin + lift.repMax) / 2);
  const rows = [0, 1, 2].map((i) => ({ uid: `${uid}r${i}`, setNumber: i + 1, isWarmup: false, targetReps, weightKg: null }));
  return edited(plan, [...plan.exercises, cardFor(lift, uid, rows)], now);
}

/** Takes the unticked rows. A card with a ticked set stays: it happened. */
export function removeCard(plan: LivePlan, cardUid: string, done: DoneSet[], now: number): LivePlan {
  const pinned = pinRows(plan, done);
  const bound = bind(pinned, done).cards.find((c) => c.card.uid === cardUid);
  if (!bound) return plan;
  const kept = bound.rows.filter((r) => r.set).map((r) => r.row);
  if (!kept.length) return edited(pinned, pinned.exercises.filter((c) => c !== bound.card), now);
  if (kept.length === bound.card.sets.length) return plan;
  return withRows(pinned, cardUid, now, () => kept);
}

/** `to` is the card's new index, held inside the list. */
export function moveCard(plan: LivePlan, cardUid: string, to: number, now: number): LivePlan {
  const from = plan.exercises.findIndex((c) => c.uid === cardUid);
  if (from < 0) return plan;
  const at = clamp(Math.trunc(to), 0, plan.exercises.length - 1);
  if (at === from) return plan;
  const rest = plan.exercises.filter((_, i) => i !== from);
  return edited(plan, insert(rest, at, plan.exercises[from]), now);
}

/** One more like the last working row. */
export function addRow(plan: LivePlan, cardUid: string, uid: string, now: number): LivePlan {
  return withRows(plan, cardUid, now, (rows) => {
    if (rows.length >= MAX_ROWS || hasRow(plan, uid)) return rows;
    const last = [...rows].reverse().find((r) => !r.isWarmup) ?? rows[rows.length - 1];
    return [...rows, { uid, setNumber: 0, isWarmup: false, targetReps: last?.targetReps ?? 8, weightKg: last?.weightKg ?? null }];
  });
}

/** Half the first working weight (to a 2.5 kg plate step) for 4 more reps, 12 at most. */
export function addWarmup(plan: LivePlan, cardUid: string, uid: string, now: number): LivePlan {
  return withRows(plan, cardUid, now, (rows) => {
    if (rows.length >= MAX_ROWS || hasRow(plan, uid)) return rows;
    const work = rows.find((r) => !r.isWarmup) ?? rows[0];
    return insert(rows, warmupEnd(rows), {
      uid,
      setNumber: 0,
      isWarmup: true,
      targetReps: Math.min(12, (work?.targetReps ?? 8) + 4),
      weightKg: work?.weightKg != null ? Math.round((work.weightKg * 0.5) / 2.5) * 2.5 : null,
    });
  });
}

/** The last row of a card stays; the card is removed as a whole instead. */
export function removeRow(plan: LivePlan, cardUid: string, rowUid: string, now: number): LivePlan {
  return withRows(plan, cardUid, now, (rows) =>
    rows.length > 1 && rows.some((r) => r.uid === rowUid) ? rows.filter((r) => r.uid !== rowUid) : rows,
  );
}

/** Seconds, held to 15 to 600; not a number changes nothing. */
export function setRest(plan: LivePlan, cardUid: string, sec: number, now: number): LivePlan {
  const card = plan.exercises.find((c) => c.uid === cardUid);
  if (!card || !Number.isFinite(sec)) return plan;
  const restSec = clamp(Math.round(sec), 15, 600);
  if (card.restSec === restSec) return plan;
  return edited(plan, plan.exercises.map((c) => (c === card ? { ...c, restSec } : c)), now);
}

/** Undo of `removeRow`. Nothing happens when the row is already there. */
export function putRowBack(plan: LivePlan, cardUid: string, row: PlanRow, index: number, now: number): LivePlan {
  return withRows(plan, cardUid, now, (rows) =>
    hasRow(plan, row.uid) ? rows : insert(rows, clamp(index, 0, rows.length), row),
  );
}

/** Undo of `removeCard`. Nothing happens when a card with that `uid` is there. */
export function putCardBack(plan: LivePlan, card: PlanCard, index: number, now: number): LivePlan {
  if (plan.exercises.some((c) => c.uid === card.uid)) return plan;
  // `adopt` may have given its rows a card meanwhile: a set has one row, this one.
  const mine = new Set(card.sets.map((r) => r.uid));
  const others = plan.exercises.flatMap((c) => {
    const sets = c.sets.filter((r) => !mine.has(r.uid));
    if (sets.length === c.sets.length) return [c];
    return sets.length ? [{ ...c, sets }] : [];
  });
  return edited(plan, insert(others, clamp(index, 0, others.length), card), now);
}

/** A new warm-up goes after the warm-ups; a new working set before the working rows. */
export function setWarmup(plan: LivePlan, rowUid: string, on: boolean, now: number): LivePlan {
  const card = plan.exercises.find((c) => c.sets.some((r) => r.uid === rowUid));
  if (!card) return plan;
  return withRows(plan, card.uid, now, (rows) => {
    const row = rows.find((r) => r.uid === rowUid)!;
    if (row.isWarmup === on) return rows;
    const others = rows.filter((r) => r !== row);
    // Both cases are the same place: the boundary between the two blocks.
    return insert(others, warmupEnd(others), { ...row, isWarmup: on });
  });
}

/**
 * Trade a lift. Ticked rows stay on the old card; the rows still to do move to
 * a new card right after it, keeping their reps and losing their weights (those
 * belonged to the other lift). `uid` names the new card and prefixes its rows.
 */
export function swapCard(plan: LivePlan, cardUid: string, lift: Lift, uid: string, done: DoneSet[], now: number): LivePlan {
  if (plan.exercises.some((c) => c.uid === uid)) return plan;
  const pinned = pinRows(plan, done);
  const bound = bind(pinned, done).cards.find((c) => c.card.uid === cardUid);
  if (!bound) return plan;
  const old = bound.card;
  const kept = bound.rows.filter((r) => r.set).map((r) => r.row);
  let todo = bound.rows.filter((r) => !r.set).map((r) => r.row);
  if (!todo.length) {
    const targetReps = old.sets[old.sets.length - 1]?.targetReps ?? Math.round((lift.repMin + lift.repMax) / 2);
    todo = [{ uid: '', setNumber: 1, isWarmup: false, targetReps, weightKg: null }];
  }
  const next = cardFor(lift, uid, todo.map((r, i) => ({ ...r, uid: `${uid}r${i}`, weightKg: null })));
  const put = kept.length ? [{ ...old, sets: kept }, next] : [next];
  return edited(pinned, pinned.exercises.flatMap((c) => (c === old ? put : [c])), now);
}

/** A row and the set ticked on it, if any. */
export interface BoundRow {
  row: PlanRow;
  set: DoneSet | null;
}
/** `bind`'s answer: the plan's cards in order, and what fits none of them. */
export interface Bound {
  cards: { card: PlanCard; rows: BoundRow[] }[];
  /** Sets with no row. Give them one with `adopt`; never hide them. */
  orphans: DoneSet[];
}

/** Ids when both have one, else names: the server keeps own lifts by name only. */
const sameLift = (card: PlanCard, set: DoneSet) =>
  card.exerciseId && set.exerciseId ? card.exerciseId === set.exerciseId : card.name === set.exerciseName;

/**
 * Puts each set on its row: by `uid`, else (`srv-` sets only) the first free row
 * of its lift with the same `setNumber`. Every other set is an orphan.
 */
export function bind(plan: LivePlan, done: DoneSet[]): Bound {
  const cards = plan.exercises.map((card) => ({ card, rows: card.sets.map((row): BoundRow => ({ row, set: null })) }));
  const byUid = new Map(cards.flatMap((c) => c.rows.map((r) => [r.row.uid, r] as const)));
  const left: DoneSet[] = [];
  // Every exact match first, so a by-number guess never takes a named row.
  for (const set of done) {
    const slot = byUid.get(set.uid);
    if (slot && !slot.set) slot.set = set;
    else left.push(set);
  }
  const orphans = left.filter((set) => {
    if (!set.uid.startsWith('srv-')) return true;
    for (const c of cards) {
      if (!sameLift(c.card, set)) continue;
      const slot = c.rows.find((r) => !r.set && r.row.setNumber === set.setNumber);
      if (slot) {
        slot.set = set;
        return false;
      }
    }
    return true;
  });
  return { cards, orphans };
}

/**
 * Give every row matched by number its set's `uid`, so renumbering or moving a
 * card cannot move the set. Call it before every edit and before `adopt`. Not an
 * edit of the plan, so `editedAt` stays.
 */
export function pinRows(plan: LivePlan, done: DoneSet[]): LivePlan {
  const moved = new Map<string, string>();
  for (const c of bind(plan, done).cards)
    for (const { row, set } of c.rows) if (set && set.uid !== row.uid) moved.set(row.uid, set.uid);
  if (!moved.size) return plan;
  return {
    ...plan,
    exercises: plan.exercises.map((c) => ({
      ...c,
      sets: c.sets.map((r) => (moved.has(r.uid) ? { ...r, uid: moved.get(r.uid)! } : r)),
    })),
  };
}

/**
 * A row for each orphan: on the first card of its lift, else on a new card at
 * the end. It can move rows, so `pinRows` comes first here too.
 */
export function adopt(plan: LivePlan, orphans: DoneSet[], now: number): LivePlan {
  let cards = plan.exercises;
  for (const set of [...orphans].sort((a, b) => a.setNumber - b.setNumber)) {
    if (cards.some((c) => c.sets.some((r) => r.uid === set.uid))) continue;
    const row: PlanRow = {
      uid: set.uid,
      setNumber: 0,
      isWarmup: !!set.isWarmup,
      targetReps: set.targetReps ?? set.actualReps,
      weightKg: set.weightKg,
    };
    const card = cards.find((c) => sameLift(c, set));
    if (card) {
      const at = row.isWarmup ? warmupEnd(card.sets) : card.sets.length;
      cards = cards.map((c) => (c === card ? { ...c, sets: insert(c.sets, at, row) } : c));
    } else {
      // ponytail: a set says nothing about its lift but id and name; the rest is a plain default.
      cards = [...cards, {
        uid: `c-${set.uid}`, exerciseId: set.exerciseId ?? '', name: set.exerciseName, primaryMuscle: '',
        equipment: '', mechanic: null, restSec: 90, sets: [row], fromHistory: false,
      }];
    }
  }
  return cards === plan.exercises ? plan : edited(plan, cards, now);
}

// ── self-check ──────────────────────────────────────────────────────
export const __selfcheck = () => {
  const ok = (v: unknown, m: string) => {
    if (!v) throw new Error(`plan: ${m}`);
  };
  const lift: Lift = { id: 'sq', name: 'Squat', primary: ['quads'], equipment: 'barbell', mechanic: 'compound', restSec: 120, repMin: 5, repMax: 8 };
  const p = addCard(ensureUids(null), lift, 'a', 1);
  ok(p.exercises[0].sets.length === 3 && p.exercises[0].sets[0].targetReps === 7, 'a new card has 3 rows mid-range');
  ok(removeRow(removeRow(removeRow(p, 'a', 'ar0', 2), 'a', 'ar1', 3), 'a', 'ar2', 4).exercises[0].sets.length === 1, 'the last row stays');
  ok(setRest(p, 'a', 5, 2).exercises[0].restSec === 15 && setRest(p, 'a', 9999, 2).exercises[0].restSec === 600, 'rest is clamped');
  ok(setRest(p, 'a', 120, 2) === p, 'no change returns the same object');
  ok(setRest(p, 'a', 60, 0).editedAt === 2, 'editedAt never goes backwards');
  const srv: DoneSet = { uid: 'srv-9', exerciseName: 'Squat', setNumber: 2, actualReps: 5, weightKg: 100 };
  const warmed = addWarmup(pinRows(p, [srv]), 'a', 'w', 3);
  ok(bind(warmed, [srv]).cards[0].rows.find((r) => r.set)?.row.setNumber === 3, 'a pinned set moves with its row');
  return 'plan ok';
};
