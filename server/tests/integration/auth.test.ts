import { startApp, stopApp, call, newUser, uniqueEmail, adminLogin, PASSWORD } from '../helpers/app';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { TEST_JWT_SECRET } from '../helpers/testEnv';

before(startApp);
after(stopApp);

test('register returns a token pair and a safe user object', async () => {
  const email = uniqueEmail('reg');
  const r = await call('POST', '/api/auth/register', { body: { name: 'Reg Test', email, password: PASSWORD } });
  assert.equal(r.status, 201);
  assert.ok(r.json.token && r.json.refreshToken);
  assert.equal(r.json.user.email, email);
  const raw = r.text;
  for (const leak of ['password', 'stripeCustomerId', 'sessionsValidAfter', '$2b$', '$2a$']) assert.ok(!raw.includes(leak), `leaked ${leak}`);
});

test('registering the same email twice is refused, whatever the letter case', async () => {
  const email = uniqueEmail('dup');
  assert.equal((await call('POST', '/api/auth/register', { body: { name: 'A', email, password: PASSWORD } })).status, 201);
  const again = await call('POST', '/api/auth/register', { body: { name: 'A', email: email.toUpperCase(), password: PASSWORD } });
  assert.equal(again.status, 400);
});

test('registration validates its input', async () => {
  const cases: unknown[] = [
    { name: 'A', email: 'not-an-email', password: PASSWORD },
    { name: 'A', email: uniqueEmail(), password: 'short' },
    { name: 'A', email: uniqueEmail(), password: 'x'.repeat(200) },
    { name: 'A', email: { $gt: '' }, password: PASSWORD },
    { name: 'A', email: uniqueEmail(), password: { $ne: null } },
    { name: ['a'], email: uniqueEmail(), password: PASSWORD },
    {},
  ];
  for (const body of cases) {
    const r = await call('POST', '/api/auth/register', { body });
    assert.equal(r.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 60)}, got ${r.status}`);
  }
});

test('login works, and a wrong password gets the same generic answer as an unknown email', async () => {
  const u = await newUser('login');
  const ok = await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } });
  assert.equal(ok.status, 200);
  const wrong = await call('POST', '/api/auth/login', { body: { email: u.email, password: 'Wrong-Pass-9' } });
  const unknown = await call('POST', '/api/auth/login', { body: { email: uniqueEmail('nobody'), password: 'Wrong-Pass-9' } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.json.message, unknown.json.message, 'a different message would reveal which emails exist');
});

test('NoSQL operators in the login body are rejected', async () => {
  const r = await call('POST', '/api/auth/login', { body: { email: { $gt: '' }, password: { $gt: '' } } });
  assert.ok(r.status === 400 || r.status === 401);
  assert.ok(!r.json.token);
});

test('five wrong passwords lock the account, even for the right password', async () => {
  const u = await newUser('lock');
  for (let i = 0; i < 5; i++) await call('POST', '/api/auth/login', { body: { email: u.email, password: 'Wrong-Pass-9' } });
  const locked = await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } });
  assert.equal(locked.status, 429);
  assert.ok(!locked.json.token);
});

test('requests without a valid token are refused', async () => {
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: 'garbage' })).status, 401);
});

test('forged and expired tokens are refused', async () => {
  const u = await newUser('forge');
  const payload = jwt.decode(u.token) as any;
  const wrongSecret = jwt.sign({ id: u.id }, 'some-other-secret-that-is-long-enough-123456');
  const noneAlg = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ id: u.id })).toString('base64url')}.`;
  const expired = jwt.sign({ id: u.id, sid: payload.sid }, TEST_JWT_SECRET, { expiresIn: -10 });
  // A token with no session id but a valid signature is still accepted: that is deliberate, so devices signed in before
  // server-side sessions existed are not logged out. Those tokens all expire within 7 days.
  for (const [label, token] of Object.entries({ wrongSecret, noneAlg, expired })) {
    assert.equal((await call('GET', '/api/auth/me', { token })).status, 401, `${label} should be refused`);
  }
  assert.equal((await call('GET', '/api/auth/me', { token: u.token })).status, 200, 'the real token still works');
});

test('refresh tokens rotate, and reusing an old one ends the whole session', async () => {
  const u = await newUser('rot');
  const first = await call('POST', '/api/auth/refresh', { body: { refreshToken: u.refreshToken } });
  assert.equal(first.status, 200);
  assert.notEqual(first.json.refreshToken, u.refreshToken);
  assert.equal((await call('GET', '/api/auth/me', { token: first.json.token })).status, 200);

  await new Promise((r) => setTimeout(r, 10_500)); // past the short double-click grace window
  const replay = await call('POST', '/api/auth/refresh', { body: { refreshToken: u.refreshToken } });
  assert.equal(replay.status, 401);
  const stolenWorks = await call('POST', '/api/auth/refresh', { body: { refreshToken: first.json.refreshToken } });
  assert.equal(stolenWorks.status, 401, 'the replay must also end the session the newer token belongs to');
});

test('logout ends the session on the server straight away', async () => {
  const u = await newUser('out');
  assert.equal((await call('GET', '/api/auth/me', { token: u.token })).status, 200);
  assert.equal((await call('POST', '/api/auth/logout', { token: u.token, body: { refreshToken: u.refreshToken } })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token: u.token })).status, 401, 'the old access token must stop working');
  assert.equal((await call('POST', '/api/auth/refresh', { body: { refreshToken: u.refreshToken } })).status, 401);
});

test('changing the password signs out other devices and rejects a wrong current password', async () => {
  const u = await newUser('pw');
  const other = await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } });
  const bad = await call('PUT', '/api/auth/change-password', { token: u.token, body: { currentPassword: 'Nope-Nope-1', newPassword: 'Brand-New-Pass-2' } });
  assert.equal(bad.status, 400);
  const same = await call('PUT', '/api/auth/change-password', { token: u.token, body: { currentPassword: PASSWORD, newPassword: PASSWORD } });
  assert.equal(same.status, 400);
  const ok = await call('PUT', '/api/auth/change-password', { token: u.token, body: { currentPassword: PASSWORD, newPassword: 'Brand-New-Pass-2' } });
  assert.equal(ok.status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token: other.json.token })).status, 401, 'other devices are signed out');
  assert.equal((await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: u.email, password: 'Brand-New-Pass-2' } })).status, 200);
});

test('a user cannot make themselves an admin or change their plan through the profile route', async () => {
  const u = await newUser('promote');
  await call('PUT', '/api/auth/profile', { token: u.token, body: { name: 'Renamed', userRole: 'Admin', plan: 'premium', stripeCustomerId: 'cus_x' } });
  const me = await call('GET', '/api/auth/me', { token: u.token });
  assert.equal(me.json.user.userRole, 'User');
  assert.notEqual(me.json.user.plan, 'premium');
  const admin = await call('GET', '/api/admin/dashboard-stats', { token: u.token });
  assert.equal(admin.status, 403);
});

test('admin signs in from environment variables and can reach admin routes', async () => {
  const a = await adminLogin();
  assert.equal((await call('GET', '/api/admin/dashboard-stats', { token: a.token })).status, 200);
  const log = await call('GET', '/api/admin/audit-log', { token: a.token });
  assert.equal(log.status, 200);
  assert.ok(JSON.stringify(log.json).includes('auth.login'), 'sign-ins are written to the audit log');
});

test('guest sessions cannot reach admin routes', async () => {
  const g = await call('POST', '/api/auth/guest');
  assert.equal(g.status, 201);
  assert.equal((await call('GET', '/api/admin/dashboard-stats', { token: g.json.token })).status, 403);
});
