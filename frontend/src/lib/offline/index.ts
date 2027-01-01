/**
 * Offline-first layer for workout logging (and the few other writes made in the
 * gym). `@/lib/offline` is this file; it holds no logic.
 *
 * The gym is the worst-connected room most people train in, so every write in a
 * session goes to a local outbox first and is replayed against the API when the
 * connection returns.
 *
 * Load-bearing: every file that calls `registerOp` must be imported here, so its
 * handler exists before the first flush whichever function a page imports. The
 * bare imports say that out loud; do not add `sideEffects: false` to package.json.
 */
import './workout';
import './social';
import './rewards';
import './body-weight';

export {
  dropRefused, flushOutbox, getRefused, pendingCount, resolveSessionId, retryRefused, startAutoSync, subscribe, syncState,
} from './core';
export type { RefusedOp } from './core';
export type { CachedSet, FinishPayload } from './workout';
export {
  cacheSession, getCachedSession, getSessionPlan, materializeSets, queueBinSession, queueCompleteSession,
  queueDeleteSet, queueLogSet, queuePutSet, queueRemoveSet, queueStartSession, setSessionNotes,
} from './workout';
export { queueReaction } from './social';
export { queueClaim } from './rewards';
export { queueBodyWeight } from './body-weight';
