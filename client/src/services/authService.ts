import api from './api';
import type { User } from '../utils/types';

export const authService = {
  register: (data: { name: string; email: string; password: string; userRole?: string }) =>
    api.post('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),

  // Bounded so a slow or stuck backend can never leave the app on a blank screen.
  getMe: () => api.get('/auth/me', { timeout: 15000 }),

  updateProfile: (data: Partial<User>) =>
    api.put('/auth/profile', data),
};
