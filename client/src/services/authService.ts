import api from './api';
import type { User } from '../utils/types';

export const authService = {
  register: (data: { name: string; email: string; password: string; userRole?: string }) =>
    api.post('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),

  // Guest mode: the server creates a private, short-lived guest account for this visitor.
  guest: () => api.post('/auth/guest'),

  // Bounded so a slow or stuck backend can never leave the app on a blank screen.
  getMe: () => api.get('/auth/me', { timeout: 15000 }),

  // Password reset. resetStatus tells the UI whether the server can really send email.
  resetStatus: () => api.get<{ emailEnabled: boolean }>('/auth/reset-status', { timeout: 10000 }),
  forgotPassword: (email: string) => api.post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    api.post<{ message: string }>('/auth/reset-password', { token, password }),

  updateProfile: (data: Partial<User>) =>
    api.put('/auth/profile', data),

  // Verified on the server against the current password. Returns a fresh token for this device.
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put<{ success: boolean; token: string; refreshToken: string; message: string }>('/auth/change-password', data),
  // Ends this device's session on the server (best effort; the caller clears local storage either way).
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }, { timeout: 5000 }),
  logoutAll: () => api.post<{ success: boolean; message: string }>('/auth/logout-all'),
};
