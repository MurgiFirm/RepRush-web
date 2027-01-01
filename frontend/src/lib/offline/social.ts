/** The social writes that must survive no signal. */
import { socialApi } from '../api';
import { enqueue, registerOp, removeOps, resolveSessionId, uid } from './core';

type ReactOp = { id: string; kind: 'react'; sessionId: number; emoji: string | null };

/**
 * A reaction, a quest claim and a bodyweight entry (SPEC §10 → Offline; the
 * other two are in `rewards.ts` and `body-weight.ts`).
 *
 * All three are queued rather than posted for the same reason sets are: the gym
 * is where the signal is worst and the app is used most. Every one is safe to
 * replay — reactions are last-write-wins, claims are unique per (user, key) on
 * the server, and bodyweight relies on the op id as its idempotency key.
 */
export function queueReaction(sessionId: number, emoji: string | null) {
  // Only the newest reaction to a post matters; an earlier queued one is noise.
  // One that was already sent stays: the server may have it, and this one goes after it.
  removeOps<ReactOp & { tries?: number }>((op) => op.kind === 'react' && op.sessionId === sessionId && !op.tries);
  enqueue<ReactOp>({ id: uid(), kind: 'react', sessionId, emoji });
}

registerOp<ReactOp>('react', {
  send: (op) => socialApi.react(resolveSessionId(op.sessionId), op.emoji, op.id),
});
