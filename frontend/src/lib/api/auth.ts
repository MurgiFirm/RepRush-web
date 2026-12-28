/**
 * Sign-in, signup and password calls.
 */
import api from './client';

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  /** Signup at the end of the onboarding funnel — the whole payload in one call. */
  register: (payload: Record<string, unknown>) => api.post('/auth/register', payload),
  activate: (token: string, newPassword: string) =>
    api.post('/auth/activate', { token, newPassword }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  /**
   * Trade a verified Clerk session for a RepRush one. The backend matches the
   * verified email against an existing account, so a user who signed up with a
   * password months ago and now signs in with Google lands on their own history.
   * Answers `{ needsSignup: true }` when the address is genuinely new.
   */
  clerk: (token: string) => api.post('/auth/clerk', { token }),
  /** Which sign-in doors this server has, so /login only offers real ones. */
  providers: () => api.get('/auth/providers'),
  changePassword: (oldPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { oldPassword, newPassword }),
};
