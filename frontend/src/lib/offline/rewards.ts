/** Quest claims, queued like sets are (see `social.ts`). Safe to replay: the server keeps claims unique per (user, key). */
import { gameApi } from '../api';
import { enqueue, getQueue, registerOp, uid } from './core';

type ClaimOp = { id: string; kind: 'claim'; rewardKey: string };

/** Queue a claim; asking twice for the same reward queues it once. */
export function queueClaim(rewardKey: string) {
  if (getQueue<ClaimOp>().some((op) => op.kind === 'claim' && op.rewardKey === rewardKey)) return;
  enqueue<ClaimOp>({ id: uid(), kind: 'claim', rewardKey });
}

registerOp<ClaimOp>('claim', { send: (op) => gameApi.claim(op.rewardKey, op.id) });
