import { describe, it, expect, beforeEach } from 'vitest';
import { isAuthenticated, setAuthToken, getRefreshToken, clearAuth, clearSessionStorage } from '../utils/auth';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('auth storage helpers', () => {
  it('is signed out until a token is stored', () => {
    expect(isAuthenticated()).toBe(false);
    setAuthToken('access-1', 'refresh-1');
    expect(isAuthenticated()).toBe(true);
    expect(getRefreshToken()).toBe('refresh-1');
  });

  it('replaces the refresh token on every refresh, and keeps it when none is sent', () => {
    setAuthToken('a1', 'r1');
    setAuthToken('a2', 'r2');
    expect(localStorage.getItem('token')).toBe('a2');
    expect(getRefreshToken()).toBe('r2');
    setAuthToken('a3');
    expect(getRefreshToken()).toBe('r2');
  });

  it('removes the legacy token key when a new token is stored', () => {
    localStorage.setItem('careergpt_token', 'old');
    setAuthToken('a1', 'r1');
    expect(localStorage.getItem('careergpt_token')).toBeNull();
  });

  it('clearAuth removes every credential and the cached session data', () => {
    setAuthToken('a1', 'r1');
    localStorage.setItem('careergpt_user', '{"name":"x"}');
    sessionStorage.setItem('careergpt_draft', 'x');
    sessionStorage.setItem('unrelated', 'keep');
    clearAuth();
    expect(isAuthenticated()).toBe(false);
    expect(getRefreshToken()).toBeNull();
    expect(localStorage.getItem('careergpt_user')).toBeNull();
    expect(sessionStorage.getItem('careergpt_draft')).toBeNull();
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
  });

  it('clearSessionStorage can preserve chosen keys', () => {
    sessionStorage.setItem('careergpt_a', '1');
    sessionStorage.setItem('careergpt_b', '2');
    clearSessionStorage(['careergpt_b']);
    expect(sessionStorage.getItem('careergpt_a')).toBeNull();
    expect(sessionStorage.getItem('careergpt_b')).toBe('2');
  });
});
