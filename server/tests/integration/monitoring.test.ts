import http from 'http';
import zlib from 'zlib';

// A fake error-tracking server, started BEFORE the app is loaded so the app is configured to report to it.
const received: string[] = [];
const ingest = http.createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    let buf = Buffer.concat(chunks);
    if (req.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf);
    received.push(buf.toString('utf8'));
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
  });
});

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

let call: typeof import('../helpers/app').call;
let newUser: typeof import('../helpers/app').newUser;
let startApp: typeof import('../helpers/app').startApp;
let stopApp: typeof import('../helpers/app').stopApp;
let scrubEvent: typeof import('../../src/services/monitoring').scrubEvent;

before(async () => {
  await new Promise<void>((r) => ingest.listen(0, '127.0.0.1', r));
  const port = (ingest.address() as any).port;
  process.env.TEST_SENTRY_DSN = `http://publickey@127.0.0.1:${port}/1`; // must be set before the app is loaded
  const app = await import('../helpers/app');
  ({ call, newUser, startApp, stopApp } = app);
  ({ scrubEvent } = await import('../../src/services/monitoring'));
  await startApp();
});
after(async () => {
  await stopApp();
  await new Promise<void>((r) => ingest.close(() => r()));
});

test('a server error is reported with its route, and the report carries no user data', async () => {
  const u = await newUser('monitor');
  const noteRes = await call('POST', '/api/notes', { token: u.token, body: { title: 'x', content: 'TOP-SECRET-NOTE-BODY' } });
  // Editing a title makes the app call the AI; the AI keys are switched off in tests, so this fails with a 500 on purpose.
  const { default: Notes } = await import('../../src/models/Notes');
  const note = await Notes.create({ user: u.id, title: 'Old title', content: 'TOP-SECRET-NOTE-BODY', tags: [] });
  const failing = await call('PUT', `/api/notes/${note._id}`, { token: u.token, body: { title: 'A new title', content: 'TOP-SECRET-NOTE-BODY' } });
  assert.equal(failing.status, 500);
  assert.ok(!failing.text.includes('TOP-SECRET'), 'the client never sees internals');
  void noteRes;

  const deadline = Date.now() + 5000;
  while (!received.some((r) => r.includes('"type":"event"')) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
  const events = received.filter((r) => r.includes('"type":"event"'));
  assert.ok(events.length >= 1, 'an error report was delivered');

  const all = events.join('\n');
  assert.ok(all.includes('/api/notes/:id'), 'tagged with the route pattern, not the real id');
  assert.ok(!all.includes(String(note._id)), 'the real record id is not sent');
  for (const secret of ['TOP-SECRET', u.token, u.email, u.refreshToken, `Bearer ${u.token}`]) {
    assert.ok(!all.includes(secret), `the report must not contain ${secret.slice(0, 12)}`);
  }
  // No request headers or cookies as data (the words may still appear inside an upstream error message).
  assert.ok(!/"(authorization|cookie)"\s*:/i.test(all), 'no header or cookie fields');
});

test('scrubEvent removes user details, request data and cookies', () => {
  const dirty: any = {
    user: { email: 'a@b.co', ip_address: '1.2.3.4' },
    request: { method: 'POST', url: 'https://api/x?token=abc', headers: { authorization: 'Bearer z' }, data: { password: 'p' }, cookies: { s: '1' } },
    server_name: 'host',
    breadcrumbs: [{ message: 'GET /x' }],
    extra: { refreshToken: 'r', note: 'fine' },
  };
  const clean = scrubEvent(dirty);
  assert.equal(clean.user, undefined);
  assert.deepEqual(clean.request, { method: 'POST', url: 'https://api/x' });
  assert.equal(clean.server_name, undefined);
  assert.deepEqual(clean.breadcrumbs, []);
  assert.deepEqual(clean.extra, { note: 'fine' });
});
