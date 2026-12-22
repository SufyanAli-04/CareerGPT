/**
 * Single source of truth for plans, prices and quotas (backend).
 * The frontend mirror is client/src/config/plans.ts. Keep the two identical.
 *
 * Plan IDs stored on users: 'free' | 'pro' | 'premium'.
 * Legacy values still found in existing accounts are mapped on read:
 *   'Free Tier' -> free, 'CareerGPT Advance' -> pro, 'CareerGPT Pro' -> premium.
 */
export type PlanId = 'free' | 'pro' | 'premium';
export type QuotaKey = 'resumeAnalyses' | 'jobMatches' | 'chatMessages' | 'roadmaps' | 'interviewSessions' | 'notes';

/** Quotas that reset every billing month. The others are totals (how many you can keep). */
export const MONTHLY_KEYS: QuotaKey[] = ['resumeAnalyses', 'jobMatches', 'chatMessages', 'interviewSessions'];

export const PLANS = {
  free: {
    id: 'free', name: 'Free', priceMonthly: 0, priceQuarterly: null as number | null,
    quotas: { resumeAnalyses: 2, jobMatches: 5, chatMessages: 20, roadmaps: 1, interviewSessions: 1, notes: 3 },
  },
  pro: {
    id: 'pro', name: 'Pro', priceMonthly: 12, priceQuarterly: 29 as number | null, popular: true,
    quotas: { resumeAnalyses: 30, jobMatches: Infinity, chatMessages: 500, roadmaps: Infinity, interviewSessions: 20, notes: Infinity },
  },
  premium: {
    id: 'premium', name: 'Premium', priceMonthly: 29, priceQuarterly: null as number | null,
    quotas: { resumeAnalyses: Infinity, jobMatches: Infinity, chatMessages: Infinity, roadmaps: Infinity, interviewSessions: Infinity, notes: Infinity },
  },
} as const;

/**
 * "Unlimited" plans are never shown a cap in the UI, but the backend still enforces a
 * generous fair-use ceiling so a script cannot run up AI costs.
 */
export const FAIR_USE: Record<QuotaKey, number> = {
  resumeAnalyses: 300, jobMatches: 2000, chatMessages: 5000, roadmaps: 200, interviewSessions: 300, notes: 5000,
};

const LEGACY: Record<string, PlanId> = {
  'free tier': 'free',
  'careergpt advance': 'pro',
  'careergpt pro': 'premium',
};

export const normalizePlan = (value?: string | null): PlanId => {
  if (!value) return 'free';
  const v = String(value).trim().toLowerCase();
  if (v === 'free' || v === 'pro' || v === 'premium') return v;
  return LEGACY[v] || 'free';
};

/** The plan's advertised limit (Infinity = unlimited). */
export const advertisedLimit = (plan: PlanId, key: QuotaKey): number => PLANS[plan].quotas[key];
/** The limit actually enforced (advertised, or the fair-use ceiling for unlimited). */
export const enforcedLimit = (plan: PlanId, key: QuotaKey): number => {
  const l = advertisedLimit(plan, key);
  return Number.isFinite(l) ? l : FAIR_USE[key];
};

/** Plan ids stored in the database for each plan, including legacy spellings (for queries). */
export const DB_VALUES: Record<PlanId, string[]> = {
  free: ['free', 'Free Tier'],
  pro: ['pro', 'CareerGPT Advance'],
  premium: ['premium', 'CareerGPT Pro'],
};

/**
 * Stripe Price IDs (from env, never hardcoded) -> our plan IDs. The ONLY place Stripe ids map to plans.
 * The database stores our plan ids (free/pro/premium), never a Stripe product id.
 */
export const stripePriceEnv = () => ({
  'pro:monthly': process.env.STRIPE_PRICE_PRO_MONTHLY,
  'pro:quarterly': process.env.STRIPE_PRICE_PRO_QUARTERLY,
  'premium:monthly': process.env.STRIPE_PRICE_PREMIUM_MONTHLY,
}) as Record<string, string | undefined>;

export const planFromStripePrice = (priceId?: string | null): PlanId | null => {
  if (!priceId) return null;
  for (const [key, id] of Object.entries(stripePriceEnv())) {
    if (id && id === priceId) return key.split(':')[0] as PlanId;
  }
  return null;
};

// Failed-payment grace period is Stripe's own retry schedule (Dashboard > Settings > Billing > Subscriptions and emails):
// the plan stays active while Stripe retries, then the subscription is cancelled and the webhook drops the user to Free.
