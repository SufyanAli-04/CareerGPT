import { startApp, stopApp, call, newUser, adminLogin } from '../helpers/app';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Notes from '../../src/models/Notes';
import Resume from '../../src/models/Resume';
import User from '../../src/models/User';
import { PLANS } from '../../src/config/plans';
import { incrementUsage } from '../../src/services/usageService';

before(startApp);
after(stopApp);

const makeNote = (userId: string, title = 'Private note') =>
  Notes.create({ user: userId, title, content: 'only the owner should read this', tags: [] });

test('a user can read, edit and delete their own note', async () => {
  const alice = await newUser('alice');
  const note = await makeNote(alice.id);
  assert.equal((await call('GET', `/api/notes/${note._id}`, { token: alice.token })).status, 200);
  // Only tags change, so no AI re-analysis is triggered (the AI keys are switched off in tests).
  const upd = await call('PUT', `/api/notes/${note._id}`, { token: alice.token, body: { tags: ['edited'] } });
  assert.equal(upd.status, 200);
  assert.equal((await call('DELETE', `/api/notes/${note._id}`, { token: alice.token })).status, 200);
});

test("a user cannot read, change or delete someone else's note", async () => {
  const alice = await newUser('alice2');
  const bob = await newUser('bob');
  const note = await makeNote(alice.id);

  const read = await call('GET', `/api/notes/${note._id}`, { token: bob.token });
  assert.ok(read.status === 404 || read.status === 403, `read returned ${read.status}`);
  const edit = await call('PUT', `/api/notes/${note._id}`, { token: bob.token, body: { title: 'Hacked' } });
  assert.ok(edit.status === 404 || edit.status === 403, `edit returned ${edit.status}`);
  const del = await call('DELETE', `/api/notes/${note._id}`, { token: bob.token });
  assert.ok(del.status === 404 || del.status === 403, `delete returned ${del.status}`);

  const still = await Notes.findById(note._id);
  assert.ok(still, 'the note must still exist');
  assert.equal(still!.title, 'Private note', 'and it must be unchanged');
  assert.equal(String(still!.user), alice.id);
});

test("the notes list only ever contains the caller's own notes", async () => {
  const alice = await newUser('alice3');
  const bob = await newUser('bob2');
  await makeNote(alice.id, 'alice secret');
  await makeNote(bob.id, 'bob own');
  const list = await call('GET', '/api/notes', { token: bob.token });
  assert.equal(list.status, 200);
  assert.ok(!list.text.includes('alice secret'));
  assert.ok(list.text.includes('bob own'));
});

test('a note update cannot move the note to another account', async () => {
  const alice = await newUser('alice4');
  const bob = await newUser('bob3');
  const note = await makeNote(alice.id);
  const r = await call('PUT', `/api/notes/${note._id}`, { token: alice.token, body: { tags: ['mine'], user: bob.id } });
  assert.equal(r.status, 200);
  const after = await Notes.findById(note._id);
  assert.equal(String(after!.user), alice.id);
  assert.deepEqual(after!.tags, ['mine']);
});

test("a user cannot read or delete someone else's resume", async () => {
  const alice = await newUser('alice5');
  const bob = await newUser('bob4');
  const resume = await Resume.create({ user: alice.id, fileName: 'cv.pdf', rawText: 'Alice private CV text' } as any);
  const read = await call('GET', `/api/resume/${resume._id}`, { token: bob.token });
  assert.ok(read.status === 404 || read.status === 403, `read returned ${read.status}`);
  assert.ok(!read.text.includes('Alice private'));
  const del = await call('DELETE', `/api/resume/${resume._id}`, { token: bob.token });
  assert.ok(del.status === 404 || del.status === 403);
  assert.ok(await Resume.findById(resume._id), 'the resume must still exist');
});

test('resume text is encrypted in the database but readable through the app', async () => {
  const alice = await newUser('alice6');
  const resume = await Resume.create({ user: alice.id, fileName: 'cv.pdf', rawText: 'Alice phone 0300 1111111' } as any);
  const raw = await mongoose.connection.collection('resumes').findOne({ _id: resume._id });
  assert.ok(String(raw!.rawText).startsWith('enc:v1:'), 'stored value must be encrypted');
  assert.ok(!String(raw!.rawText).includes('0300'));
  assert.equal((await Resume.findById(resume._id))!.rawText, 'Alice phone 0300 1111111');
});

test('malformed ids get a clean 404, not a server error', async () => {
  const alice = await newUser('alice7');
  for (const id of ['abc', '123', '%7B%24ne%3A1%7D', 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
    const r = await call('GET', `/api/notes/${id}`, { token: alice.token });
    assert.ok(r.status === 404 || r.status === 400, `"${id}" returned ${r.status}`);
  }
});

test('a free user who has used all analyses gets 402 QUOTA_EXCEEDED, enforced by the server', async () => {
  const u = await newUser('quota');
  await call('GET', '/api/usage', { token: u.token }); // opens the user's monthly counting period
  const limit = PLANS.free.quotas.resumeAnalyses;
  for (let i = 0; i < limit; i++) await incrementUsage(u.id, 'resumeAnalyses');
  const r = await call('POST', '/api/resume/upload', { token: u.token });
  assert.equal(r.status, 402);
  assert.equal(r.json.code, 'QUOTA_EXCEEDED');
  assert.equal(r.json.limit, limit);
});

test('a paid plan raises the limit for the same usage', async () => {
  const u = await newUser('paid');
  await call('GET', '/api/usage', { token: u.token });
  await User.updateOne({ _id: u.id }, { $set: { plan: 'pro' } });
  for (let i = 0; i < PLANS.free.quotas.resumeAnalyses; i++) await incrementUsage(u.id, 'resumeAnalyses');
  const r = await call('POST', '/api/resume/upload', { token: u.token });
  assert.notEqual(r.status, 402, 'Pro allows more analyses than Free');
});

test('the usage endpoint reports the caller’s own numbers', async () => {
  const u = await newUser('usage');
  await call('GET', '/api/usage', { token: u.token }); // opens the monthly counting period
  await incrementUsage(u.id, 'chatMessages');
  const r = await call('GET', '/api/usage', { token: u.token });
  assert.equal(r.status, 200);
  assert.equal(r.json.usage.chatMessages.used, 1);
  assert.equal(r.json.usage.chatMessages.limit, PLANS.free.quotas.chatMessages);
});

test('admin routes need an admin: users and anonymous callers are refused', async () => {
  const u = await newUser('plain');
  for (const path of ['/api/admin/users', '/api/admin/dashboard-stats', '/api/admin/audit-log', '/api/admin/job-listings']) {
    assert.equal((await call('GET', path)).status, 401, `${path} anonymous`);
    assert.equal((await call('GET', path, { token: u.token })).status, 403, `${path} as user`);
  }
});

test('suspending a user locks them out immediately', async () => {
  const admin = await adminLogin();
  const u = await newUser('suspend');
  assert.equal((await call('GET', '/api/auth/me', { token: u.token })).status, 200);
  const s = await call('PUT', `/api/admin/users/${u.id}/suspend`, { token: admin.token });
  assert.equal(s.status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token: u.token })).status, 403, 'the existing token is refused as suspended');
  assert.equal((await call('POST', '/api/auth/login', { body: { email: u.email, password: (await import('../helpers/app')).PASSWORD } })).status, 403, 'and so is a new sign-in');
});
