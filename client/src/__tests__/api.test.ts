import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import api from '../services/api';
import { setAuthToken } from '../utils/auth';

vi.mock('../utils/toast', () => ({ errorToast: vi.fn(), successToast: vi.fn() }));

const reply = (config: InternalAxiosRequestConfig, status: number, data: unknown = {}) => {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 200 && status < 300) return Promise.resolve(response);
  return Promise.reject(new AxiosError(`status ${status}`, String(status), config, null, response as any));
};

let seen: { url?: string; auth?: string }[] = [];

beforeEach(() => {
  localStorage.clear();
  seen = [];
  vi.restoreAllMocks();
});

describe('api client: automatic token refresh', () => {
  it('attaches the access token to every request', async () => {
    setAuthToken('access-1', 'refresh-1');
    api.defaults.adapter = (async (config) => {
      seen.push({ url: config.url, auth: String(config.headers.Authorization) });
      return reply(config, 200, { ok: true });
    }) as AxiosAdapter;
    await api.get('/anything');
    expect(seen[0].auth).toBe('Bearer access-1');
  });

  it('on a 401 it refreshes once, retries the request with the new token, and succeeds', async () => {
    setAuthToken('expired', 'refresh-1');
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { token: 'fresh', refreshToken: 'refresh-2' } });
    api.defaults.adapter = (async (config) => {
      seen.push({ url: config.url, auth: String(config.headers.Authorization) });
      return config.headers.Authorization === 'Bearer fresh' ? reply(config, 200, { ok: true }) : reply(config, 401);
    }) as AxiosAdapter;

    const res = await api.get('/notes');
    expect(res.data).toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBe('fresh');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-2');
    expect(seen.map((s) => s.auth)).toEqual(['Bearer expired', 'Bearer fresh']);
  });

  it('several requests failing together share ONE refresh (refresh tokens work only once)', async () => {
    setAuthToken('expired', 'refresh-1');
    const refresh = vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ data: { token: 'fresh', refreshToken: 'refresh-2' } }), 20)),
    );
    api.defaults.adapter = (async (config) =>
      config.headers.Authorization === 'Bearer fresh' ? reply(config, 200, { ok: true }) : reply(config, 401)) as AxiosAdapter;

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(results.every((r) => r.data.ok)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('a failed sign-in is passed to the page, not turned into a redirect or a refresh', async () => {
    setAuthToken('x', 'refresh-1');
    const refresh = vi.spyOn(axios, 'post');
    api.defaults.adapter = (async (config) => reply(config, 401, { message: 'Invalid email or password' })) as AxiosAdapter;
    await expect(api.post('/auth/login', { email: 'a@b.co', password: 'x' })).rejects.toMatchObject({ response: { status: 401 } });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('without a refresh token a 401 just fails (no refresh loop)', async () => {
    localStorage.setItem('token', 'expired');
    const refresh = vi.spyOn(axios, 'post');
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, pathname: '/login', assign });
    api.defaults.adapter = (async (config) => reply(config, 401)) as AxiosAdapter;
    await expect(api.get('/notes')).rejects.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
