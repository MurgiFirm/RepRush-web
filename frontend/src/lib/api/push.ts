/**
 * Web push subscription.
 */
import api from './client';

// ─── Push notifications ───────────────────────────────────────────────────────
export const pushApi = {
  getVapid: () => api.get('/push/vapid'),
  getStatus: () => api.get('/push/status'),
  subscribe: (subscription: any) => api.post('/push/subscribe', { subscription }),
  unsubscribe: (endpoint: string) => api.post('/push/unsubscribe', { endpoint }),
  test: () => api.post('/push/test'),
};
