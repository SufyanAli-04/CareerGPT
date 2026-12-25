import '../helpers/testEnv';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { text, email, oneOf, int, stringList, isObjectId } from '../../src/utils/validate';

test('text accepts plain strings within the limits and trims them', () => {
  assert.equal(text('  hello  ', 10), 'hello');
  assert.equal(text('', 10, 1), undefined);
  assert.equal(text('x'.repeat(11), 10), undefined);
});

test('text rejects anything that is not a string (objects, arrays, numbers)', () => {
  for (const bad of [{ $ne: null }, ['a'], 5, null, undefined, true]) assert.equal(text(bad, 50), undefined);
});

test('email accepts a normal address (lower-cased) and rejects the rest', () => {
  assert.equal(email('A@B.co'), 'a@b.co');
  assert.equal(email('  jane@example.com  '), 'jane@example.com');
  for (const bad of ['nope', 'a@b', '@b.co', 'a b@c.co', { $gt: '' }, ['a@b.co'], 'x'.repeat(300) + '@b.co']) {
    assert.equal(email(bad as any), undefined, `should reject ${JSON.stringify(bad).slice(0, 40)}`);
  }
});

test('oneOf only returns a value from the allowed list', () => {
  assert.equal(oneOf('Easy', ['Easy', 'Hard'] as const), 'Easy');
  assert.equal(oneOf('Medium', ['Easy', 'Hard'] as const), undefined);
  assert.equal(oneOf(['Easy'], ['Easy', 'Hard'] as const), undefined);
});

test('int stays inside its range and accepts numeric strings', () => {
  assert.equal(int('7', 0, 10), 7);
  assert.equal(int(11, 0, 10), undefined);
  assert.equal(int('1.5', 0, 10), undefined);
  assert.equal(int({ $gt: 0 }, 0, 10), undefined);
});

test('stringList trims, drops empty and over-long items, and caps the count', () => {
  assert.deepEqual(stringList([' a ', '', 'b'], 5, 10), ['a', 'b']);
  assert.deepEqual(stringList(['a', 'b', 'c'], 2, 10), ['a', 'b']);
  assert.deepEqual(stringList(['ok', 'x'.repeat(50)], 5, 10), ['ok']);
  assert.deepEqual(stringList([1, { a: 1 }, 'z'], 5, 10), ['z']);
  assert.equal(stringList('a,b', 5, 10), undefined);
  assert.equal(stringList({ length: 3 }, 5, 10), undefined);
});

test('isObjectId only accepts 24-character hex ids', () => {
  assert.equal(isObjectId('507f1f77bcf86cd799439011'), true);
  for (const bad of ['', 'abc', '507f1f77bcf86cd79943901', { $ne: 1 }, 'zzzzzzzzzzzzzzzzzzzzzzzz']) assert.equal(isObjectId(bad as any), false);
});
