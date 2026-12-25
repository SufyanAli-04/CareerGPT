import { describe, it, expect } from 'vitest';
import { PLANS, PLAN_ORDER, normalizePlan, planName, FREE_RESUME_QUOTA, QUARTERLY_SAVING_PCT, PRICING_FAQ, PRICING_COPY, DEMO_CHECKOUT_NOTE } from '../config/plans';

// These numbers are the published pricing. The server has the same checks (server/tests/unit/plans.test.ts), so the two
// copies of the config cannot drift apart without a test failing.
describe('pricing config', () => {
  it('has the published prices', () => {
    expect(PLANS.free.priceMonthly).toBe(0);
    expect(PLANS.pro.priceMonthly).toBe(12);
    expect(PLANS.pro.priceQuarterly).toBe(29);
    expect(PLANS.premium.priceMonthly).toBe(29);
    expect(PLAN_ORDER).toEqual(['free', 'pro', 'premium']);
  });

  it('allows exactly 2 free resume analyses and says so everywhere it quotes the number', () => {
    expect(FREE_RESUME_QUOTA).toBe(2);
    expect(PRICING_FAQ[0][1]).toContain('2 resume analyses');
  });

  it('advertises a 19% saving for the quarterly Pro price', () => {
    expect(QUARTERLY_SAVING_PCT).toBe(19);
    expect(PRICING_COPY.quarterlyNote).toContain('$29 for 3 months');
    expect(PRICING_COPY.quarterlyNote).toContain('19%');
  });

  it('keeps the plans ordered by generosity', () => {
    for (const key of Object.keys(PLANS.free.quotas) as (keyof typeof PLANS.free.quotas)[]) {
      expect(PLANS.pro.quotas[key]).toBeGreaterThanOrEqual(PLANS.free.quotas[key]);
      expect(PLANS.premium.quotas[key]).toBeGreaterThanOrEqual(PLANS.pro.quotas[key]);
    }
  });

  it('maps the old plan names to the new ones and defaults to free', () => {
    expect(normalizePlan('CareerGPT Advance')).toBe('pro');
    expect(normalizePlan('CareerGPT Pro')).toBe('premium');
    expect(normalizePlan('PREMIUM')).toBe('premium');
    expect(normalizePlan(undefined)).toBe('free');
    expect(normalizePlan('nonsense')).toBe('free');
    expect(planName('pro')).toBe('Pro');
  });

  it('labels paid checkout as a demo, so nobody thinks they are really paying', () => {
    expect(DEMO_CHECKOUT_NOTE.toLowerCase()).toContain('no real charge');
  });
});
