/**
 * Friends, the feed, leaderboards and achievements.
 */
import api, { idem } from './client';

// ─── Social (SPEC §8) ─────────────────────────────────────────────────────────
export const socialApi = {
  friends: () => api.get('/social/friends'),
  search: (q: string) => api.get('/social/search', { params: { q } }),
  addFriend: (id: number) => api.post(`/social/friends/${id}`),
  accept: (id: number) => api.post(`/social/friends/${id}/accept`),
  decline: (id: number) => api.post(`/social/friends/${id}/decline`),
  removeFriend: (id: number) => api.delete(`/social/friends/${id}`),

  referral: () => api.get('/social/referral'),
  claimReferral: (code: string) => api.post('/social/referral/claim', { code }),

  /** A post is a completed session with a `friends` / `discovery` privacy. */
  feed: (scope: 'friends' | 'discovery', before?: string) =>
    api.get('/social/feed', { params: { scope, before } }),
  post: (sessionId: number) => api.get(`/social/posts/${sessionId}`),
  myReactions: () => api.get('/social/reactions/mine'),
  react: (sessionId: number, emoji: string | null, key?: string) =>
    api.post(`/social/posts/${sessionId}/react`, { emoji }, idem(key)),
  comments: (sessionId: number) => api.get(`/social/posts/${sessionId}/comments`),
  comment: (sessionId: number, text: string) =>
    api.post(`/social/posts/${sessionId}/comments`, { text }),
  deleteComment: (id: number) => api.delete(`/social/comments/${id}`),

  leaderboard: (scope: 'friends' | 'global', metric: string) =>
    api.get('/social/leaderboard', { params: { scope, metric } }),
};

// ─── Leaderboard ──────────────────────────────────────────────────────────────
export const leaderboardApi = {
  getRelativeStrength: () => api.get('/leaderboard/relative-strength'),
  getWilks: () => api.get('/leaderboard/wilks'),
  getProgressRate: () => api.get('/leaderboard/progress-rate'),
};

// ─── Achievements ─────────────────────────────────────────────────────────────
export const achievementsApi = {
  getAchievements: () => api.get('/achievements'),
};
