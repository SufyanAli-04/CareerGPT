import '../helpers/testEnv';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, normalizePlan, advertisedLimit, enforcedLimit } from '../../src/config/plans';

test('prices match the published pricing', () => {
  assert.equal(PLANS.free.priceMonthly, 0);
  assert.equal(PLANS.pro.priceMonthly, 12);
  assert.equal(PLANS.pro.priceQuarterly, 29);
  assert.equal(PLANS.premium.priceMonthly, 29);
});

test('the free plan allows exactly 2 resume analyses a month', () => {
  assert.equal(advertisedLimit('free', 'resumeAnalyses'), 2);
  assert.equal(enforcedLimit('free', 'resumeAnalyses'), 2);
});

test('paid plans never allow less than the free plan', () => {
  for (const key of Object.keys(PLANS.free.quotas) as (keyof typeof PLANS.free.quotas)[]) {
    assert.ok(enforcedLimit('pro', key) >= enforcedLimit('free', key), `pro < free for ${key}`);
    assert.ok(enforcedLimit('premium', key) >= enforcedLimit('pro', key), `premium < pro for ${key}`);
  }
});

test('premium is unlimited in the UI but still has a backend fair-use cap', () => {
  assert.equal(advertisedLimit('premium', 'chatMessages'), Infinity);
  assert.ok(Number.isFinite(enforcedLimit('premium', 'chatMessages')));
});

test('old plan names map to the new ones and unknown values fall back to free', () => {
  assert.equal(normalizePlan('CareerGPT Advance'), 'pro');
  assert.equal(normalizePlan('CareerGPT Pro'), 'premium');
  assert.equal(normalizePlan('pro'), 'pro');
  assert.equal(normalizePlan('PREMIUM'), 'premium');
  assert.equal(normalizePlan('free'), 'free');
  assert.equal(normalizePlan(undefined), 'free');
  assert.equal(normalizePlan(null), 'free');
  assert.equal(normalizePlan('something-else'), 'free');
});
