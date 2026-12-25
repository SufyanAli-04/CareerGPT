import '../helpers/testEnv';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const KEY_A = 'a'.repeat(64);
const KEY_B = 'b'.repeat(64);

/** The module reads its keys when it is first loaded, so each scenario loads a fresh copy with its own keys. */
const load = (key: string, previous = '') => {
  process.env.DATA_ENCRYPTION_KEY = key;
  process.env.DATA_ENCRYPTION_KEY_PREVIOUS = previous;
  const path = require.resolve('../../src/utils/fieldCrypto');
  delete require.cache[path];
  return require('../../src/utils/fieldCrypto') as typeof import('../../src/utils/fieldCrypto');
};

test('a value survives encrypt then decrypt', () => {
  const c = load(KEY_A);
  const secret = 'CV of Jane Doe, phone 0300 1234567';
  const enc = c.encryptField(secret) as string;
  assert.notEqual(enc, secret);
  assert.ok(c.isEncrypted(enc));
  assert.ok(!enc.includes('Jane'));
  assert.equal(c.decryptField(enc), secret);
});

test('the same value encrypts differently each time (random IV)', () => {
  const c = load(KEY_A);
  assert.notEqual(c.encryptField('same'), c.encryptField('same'));
});

test('plain text written before encryption was on is returned unchanged', () => {
  const c = load(KEY_A);
  assert.equal(c.decryptField('legacy plain value'), 'legacy plain value');
});

test('empty values and non-strings are left alone', () => {
  const c = load(KEY_A);
  assert.equal(c.encryptField(''), '');
  assert.equal(c.encryptField(undefined), undefined);
  assert.equal(c.encryptField(42), 42);
});

test('encrypting an already encrypted value does not wrap it twice', () => {
  const c = load(KEY_A);
  const once = c.encryptField('x') as string;
  assert.equal(c.encryptField(once), once);
});

test('a tampered value is refused, never returned as garbage', () => {
  const c = load(KEY_A);
  const enc = c.encryptField('important') as string;
  const tampered = enc.slice(0, -2) + (enc.endsWith('A') ? 'BB' : 'AA');
  assert.equal(c.decryptField(tampered), '');
});

test('a value written with another key cannot be read', () => {
  const written = load(KEY_A).encryptField('secret') as string;
  assert.equal(load(KEY_B).decryptField(written), '');
});

test('key rotation: the previous key still reads old values', () => {
  const old = load(KEY_A).encryptField('written with the old key') as string;
  const rotated = load(KEY_B, KEY_A);
  assert.equal(rotated.decryptField(old), 'written with the old key');
  assert.ok(rotated.isEncrypted(rotated.encryptField('new') as string));
});

test('without a key nothing is encrypted, and the app keeps working', () => {
  const c = load('');
  assert.equal(c.encryptionEnabled(), false);
  assert.equal(c.encryptField('plain'), 'plain');
});

test('a malformed key stops the app instead of silently turning encryption off', () => {
  assert.throws(() => load('not-a-valid-key'), /64 hex characters/);
});

test.after(() => {
  load('a'.repeat(64)); // leave a valid key in place for any later test in this process
});
