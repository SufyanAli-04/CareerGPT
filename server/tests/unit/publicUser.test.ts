import '../helpers/testEnv';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicUser } from '../../src/utils/publicUser';

test('a user response never carries secrets or internal fields', () => {
  const dirty = {
    _id: '507f1f77bcf86cd799439011', name: 'Jane', email: 'jane@example.com', userRole: 'User', plan: 'pro',
    password: '$2b$hash', passwordResetTokenHash: 'x', stripeCustomerId: 'cus_123', stripeSubscriptionId: 'sub_123',
    sessionsValidAfter: new Date(), passwordChangedAt: new Date(), paymentFailedAt: new Date(), __v: 0,
  };
  const out = JSON.stringify(publicUser(dirty));
  for (const secret of ['$2b$hash', 'cus_123', 'sub_123', 'password', 'sessionsValidAfter', 'passwordResetTokenHash', 'stripe']) {
    assert.ok(!out.includes(secret), `response leaked "${secret}"`);
  }
  assert.ok(out.includes('jane@example.com'));
});
