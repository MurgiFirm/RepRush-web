/**
 * The admin screen, including exercise-plan management.
 */
import api from './client';

// ─── Admin ────────────────────────────────────────────────────────────────────
export const adminApi = {
  getStats: () => api.get('/admin/stats'),
  getActivity: () => api.get('/admin/activity'),
  getUsers: () => api.get('/admin/users'),
  getUserDetail: (id: number) => api.get(`/admin/users/${id}`),
  inviteUser: (email: string, name: string) =>
    api.post('/admin/users/invite', { email, name }),
  resendInvite: (id: number) => api.post(`/admin/users/${id}/resend-invite`),
  resetPassword: (id: number) => api.post(`/admin/users/${id}/reset-password`),
  deleteUser: (id: number) => api.delete(`/admin/users/${id}`),
  compare: (userIds: number[]) =>
    api.get('/admin/compare', { params: { users: userIds.join(',') } }),
  getUserReport: (id: number, period: 'weekly' | 'monthly') =>
    api.get(`/admin/users/${id}/report`, { params: { period } }),
  sendUserReport: (id: number, period: 'weekly' | 'monthly') =>
    api.post(`/admin/users/${id}/report/send`, { period }),
  // Exercise plans
  createPlan: (name: string, exercises: any) =>
    api.post('/exercises/plans', { name, exercises }),
  updatePlan: (id: number, data: any) => api.patch(`/exercises/plans/${id}`, data),
  deletePlan: (id: number) => api.delete(`/exercises/plans/${id}`),
  assignPlan: (planId: number, userId: number, customWeights?: any) =>
    api.post(`/exercises/plans/${planId}/assign/${userId}`, { customWeights }),
  assignPlanToAll: (planId: number, userIds: number[]) =>
    api.post(`/exercises/plans/${planId}/assign`, { userIds }),
};
