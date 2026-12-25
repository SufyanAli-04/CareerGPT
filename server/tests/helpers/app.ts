import './testEnv';
import http from 'http';
import mongoose from 'mongoose';
import app from '../../src/index';
import connectDB from '../../src/config/db';

let server: http.Server;
let base = '';
let counter = 0;

export const startApp = async (): Promise<void> => {
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
  // The app connects lazily on the first request; connect now and start every file from an empty database.
  await connectDB();
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.connection.models).map((m) => m.syncIndexes()));
};

export const stopApp = async (): Promise<void> => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await mongoose.disconnect();
};

export interface Res {
  status: number;
  headers: Headers;
  text: string;
  json: any;
}

interface Opts {
  token?: string;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
  ip?: string;
}

/** One request to the in-process app. Every call gets its own client IP so rate limits never cross between tests. */
export const call = async (method: string, path: string, opts: Opts = {}): Promise<Res> => {
  const headers: Record<string, string> = {
    'x-forwarded-for': opts.ip || `10.${(counter >> 16) & 255}.${(counter >> 8) & 255}.${counter++ & 255}`,
    ...(opts.body !== undefined || opts.rawBody !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    ...opts.headers,
  };
  const r = await fetch(base + path, {
    method,
    headers,
    body: opts.rawBody !== undefined ? opts.rawBody : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  let json: any = {};
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, headers: r.headers, text, json };
};

let n = 0;
export const uniqueEmail = (label = 'user') => `${label}-${Date.now().toString(36)}-${n++}@tests.local`;
export const PASSWORD = 'Correct-Pass-1';

/** Registers a fresh user and returns its tokens. */
export const newUser = async (label = 'user') => {
  const email = uniqueEmail(label);
  const r = await call('POST', '/api/auth/register', { body: { name: `Test ${label}`, email, password: PASSWORD } });
  if (r.status !== 201) throw new Error(`register failed: ${r.status} ${r.text}`);
  return { email, token: r.json.token as string, refreshToken: r.json.refreshToken as string, id: r.json.user._id as string };
};

export const adminLogin = async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = await import('./testEnv');
  const r = await call('POST', '/api/auth/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  if (r.status !== 200) throw new Error(`admin login failed: ${r.status} ${r.text}`);
  return { token: r.json.token as string, refreshToken: r.json.refreshToken as string };
};
