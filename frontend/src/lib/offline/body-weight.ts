/** Bodyweight entries, queued like sets are (see `social.ts`). Safe to replay: the op id is the idempotency key. */
import { bodyWeightApi } from '../api';
import { enqueue, registerOp, uid } from './core';

type BodyWeightOp = { id: string; kind: 'bodyWeight'; weightKg: number; date?: string };

/** Queue a bodyweight entry; `date` defaults to today on the server. */
export function queueBodyWeight(weightKg: number, date?: string) {
  enqueue<BodyWeightOp>({ id: uid(), kind: 'bodyWeight', weightKg, date });
}

registerOp<BodyWeightOp>('bodyWeight', {
  send: (op) => bodyWeightApi.log(op.weightKg, undefined, op.date, op.id),
});
