/**
 * Routines, folders, share links, packages and custom exercises. They live under
 * `/profile/*` on the server but belong to the training side of the app.
 */
import api from './client';

export const routinesApi = {
  routines: () => api.get('/profile/routines'),
  saveRoutine: (body: Record<string, unknown>) => api.post('/profile/routines', body),
  deleteRoutine: (id: number) => api.delete(`/profile/routines/${id}`),
  createFolder: (name: string) => api.post('/profile/folders', { name }),
  deleteFolder: (id: number) => api.delete(`/profile/folders/${id}`),
  /** Which program the Workout tab opens on. `null` clears it. */
  setDefaultFolder: (folderId: number | null) => api.post('/profile/folders/default', { folderId }),
  /** Allocate (or re-read) a folder's share link. */
  shareFolder: (id: number) => api.post(`/profile/folders/${id}/share`),
  unshareFolder: (id: number) => api.delete(`/profile/folders/${id}/share`),
  sharedFolder: (code: string) => api.get(`/profile/shared/${code}`),
  claimSharedFolder: (code: string) => api.post(`/profile/shared/${code}/claim`),
  routinePackages: () => api.get('/profile/routine-packages'),
  claimPackage: (id: string) => api.post(`/profile/routine-packages/${id}/claim`),

  exercises: () => api.get('/profile/exercises'),
  createExercise: (body: Record<string, unknown>) => api.post('/profile/exercises', body),
  deleteExercise: (id: number) => api.delete(`/profile/exercises/${id}`),
};
