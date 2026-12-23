export const isAuthenticated = () => {
  return !!localStorage.getItem('token');
};

// The access token is short-lived; the refresh token (single use, replaced on every refresh) keeps the device signed in.
export const setAuthToken = (token: string, refreshToken?: string) => {
  localStorage.setItem('token', token);
  localStorage.removeItem('careergpt_token');
  if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
};

export const getRefreshToken = () => localStorage.getItem('refresh_token');

export const clearSessionStorage = (preserveKeys: string[] = []) => {
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const key = sessionStorage.key(i);
    if (key && (key.startsWith('careergpt_') || key === 'just_signed_up')) {
      if (preserveKeys.includes(key)) continue;
      sessionStorage.removeItem(key);
    }
  }
};

export const clearAuth = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('careergpt_token');
  localStorage.removeItem('careergpt_user');
  clearSessionStorage();
};
