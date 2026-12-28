/**
 * The signed-in account: profile fields, photo and onboarding flags.
 */
import api from './client';

// ─── Users ───────────────────────────────────────────────────────────────────
export const usersApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data: any) => api.patch('/users/profile', data),
  uploadImage: (imageBase64: string) =>
    api.post('/users/profile/image', { imageBase64 }),
  getOnboarding: () => api.get('/users/onboarding'),
  dismissOnboarding: () => api.patch('/users/onboarding/dismiss'),
};
