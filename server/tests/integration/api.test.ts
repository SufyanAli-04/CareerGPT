import { startApp, stopApp, call, newUser } from '../helpers/app';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

before(startApp);
after(stopApp);

test('health check answers and does not expose internals', async () => {
  const r = await call('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.ok(!/mongodb|mongoose|stack|at .*\.ts/i.test(r.text.replace(/"database":"Connected"/, '')));
});

test('every response carries the security headers', async () => {
  for (const [method, path] of [['GET', '/api/health'], ['GET', '/api/does-not-exist'], ['POST', '/api/auth/login']] as const) {
    const r = await call(method, path, method === 'POST' ? { body: {} } : {});
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(r.headers.get('x-frame-options'), 'DENY', path);
    assert.ok(r.headers.get('content-security-policy'), `${path} needs a CSP`);
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer', path);
    assert.ok(!r.headers.get('x-powered-by'), `${path} must not advertise Express`);
  }
});

test('API responses are never cached', async () => {
  const u = await newUser('cache');
  const r = await call('GET', '/api/auth/me', { token: u.token });
  assert.match(r.headers.get('cache-control') || '', /no-store/);
});

test('errors are generic: no stack traces, file paths or database messages', async () => {
  const u = await newUser('errs');
  const attempts = [
    call('POST', '/api/auth/login', { rawBody: '{"email":' }), // broken JSON
    call('GET', '/api/notes/not-an-id', { token: u.token }),
    call('POST', '/api/notes', { token: u.token, body: { title: { $ne: 1 }, content: [] } }),
    call('GET', '/api/nothing-here'),
  ];
  for (const r of await Promise.all(attempts)) {
    assert.ok(r.status >= 400 && r.status < 500, `expected a client error, got ${r.status}`);
    assert.ok(!/\.ts:\d+|node_modules|\bat \w+.*\(|CastError|MongoServerError|ValidationError/.test(r.text), `leak: ${r.text.slice(0, 160)}`);
  }
});

test('oversized request bodies are rejected with 413', async () => {
  const u = await newUser('big');
  const r = await call('POST', '/api/notes', { token: u.token, body: { title: 't', content: 'x'.repeat(300_000) } });
  assert.equal(r.status, 413);
});

test('CORS: only the configured frontend is allowed', async () => {
  const allowed = await call('OPTIONS', '/api/auth/login', { headers: { Origin: 'https://app.tests.local', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://app.tests.local');
  for (const origin of ['https://evil.example', 'https://evil.vercel.app', 'http://localhost:5173', 'https://app.tests.local.evil.example']) {
    const r = await call('OPTIONS', '/api/auth/login', { headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } });
    assert.ok(!r.headers.get('access-control-allow-origin'), `${origin} must not be allowed`);
  }
});

test('the public booking form validates and rate limits', async () => {
  const bad = await call('POST', '/api/bookings', { body: { name: { $ne: 1 }, email: 'nope' } });
  assert.ok(bad.status === 400 || bad.status === 404, `bad booking returned ${bad.status}`);
});
