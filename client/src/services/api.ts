import axios from 'axios';
import { errorToast } from '../utils/toast';
import { getRefreshToken, setAuthToken } from '../utils/auth';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

const isAuthRequest = (url?: string) => {
  if (!url) return false;
  return url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/refresh') || url.includes('/auth/logout');
};

// The access token lasts 15 minutes. When it runs out, swap the refresh token for a new pair and retry the request once.
// Several requests failing together share ONE refresh, because every refresh token works only once.
let refreshing: Promise<boolean> | null = null;
const refreshSession = (): Promise<boolean> => {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = axios
      .post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken }, { timeout: 15000 })
      .then((res) => {
        setAuthToken(res.data.token, res.data.refreshToken);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle errors globally
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retried && !isAuthRequest(original.url) && getRefreshToken()) {
      original._retried = true;
      if (await refreshSession()) {
        original.headers.Authorization = `Bearer ${localStorage.getItem('token')}`;
        return api(original);
      }
    }

    // Keep auth request errors in-page so login/register toasts can be shown.
    if (isAuthRequest(error.config?.url)) {
      return Promise.reject(error);
    }

    // Handle 401 globally — redirect to login for protected endpoints only.
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('careergpt_token');
      localStorage.removeItem('careergpt_user');
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
      return Promise.reject(error);
    }

    // Handle network errors
    if (!error.response) {
      errorToast('Network error - check your connection 🌐');
      return Promise.reject(error);
    }

    // Handle server errors (5xx) - show backend message if available
    if (error.response.status >= 500) {
      const message = error.response?.data?.message || 'Server error - please try again later';
      errorToast(message);
      return Promise.reject(error);
    }

    // Plan limit reached: open the upgrade modal (the component's own catch should stay quiet).
    if (error.response.data?.code === 'QUOTA_EXCEEDED') {
      window.dispatchEvent(new CustomEvent('careergpt:quota-exceeded', { detail: error.response.data }));
      return Promise.reject(error);
    }

    // For other errors, let the component handle them
    return Promise.reject(error);
  }
);

export default api;
