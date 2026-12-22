/**
 * Single source of truth for plans, prices, quotas and pricing copy (frontend).
 * The backend mirror is server/src/config/plans.ts. Keep the two identical.
 *
 * Every pricing surface (landing, /pricing, onboarding, settings, upgrade modal, FAQ)
 * reads from here so the numbers can never disagree again.
 */
export type PlanId = 'free' | 'pro' | 'premium';
export type QuotaKey = 'resumeAnalyses' | 'jobMatches' | 'chatMessages' | 'roadmaps' | 'interviewSessions' | 'notes';

export const PLANS = {
  free: {
    id: 'free' as PlanId, name: 'Free', priceMonthly: 0, priceQuarterly: null as number | null,
    quotas: { resumeAnalyses: 2, jobMatches: 5, chatMessages: 20, roadmaps: 1, interviewSessions: 1, notes: 3 },
  },
  pro: {
    id: 'pro' as PlanId, name: 'Pro', priceMonthly: 12, priceQuarterly: 29 as number | null, popular: true,
    quotas: { resumeAnalyses: 30, jobMatches: Infinity, chatMessages: 500, roadmaps: Infinity, interviewSessions: 20, notes: Infinity },
  },
  premium: {
    id: 'premium' as PlanId, name: 'Premium', priceMonthly: 29, priceQuarterly: null as number | null,
    quotas: { resumeAnalyses: Infinity, jobMatches: Infinity, chatMessages: Infinity, roadmaps: Infinity, interviewSessions: Infinity, notes: Infinity },
  },
};

export const PLAN_ORDER: PlanId[] = ['free', 'pro', 'premium'];

/** Older accounts may still carry the previous plan names; map them (Advance -> Pro, old Pro -> Premium). */
const LEGACY: Record<string, PlanId> = { 'free tier': 'free', 'careergpt advance': 'pro', 'careergpt pro': 'premium' };
export const normalizePlan = (value?: string | null): PlanId => {
  if (!value) return 'free';
  const v = String(value).trim().toLowerCase();
  if (v === 'free' || v === 'pro' || v === 'premium') return v;
  return LEGACY[v] || 'free';
};
export const planName = (value?: string | null) => PLANS[normalizePlan(value)].name;
export const planLabel = (value?: string | null) => `${planName(value)} plan`;

export const FREE_RESUME_QUOTA = PLANS.free.quotas.resumeAnalyses;
export const QUARTERLY_SAVING_PCT = Math.round((1 - (PLANS.pro.priceQuarterly as number) / (PLANS.pro.priceMonthly * 3)) * 100); // 19

/** Exact feature lists shown on every pricing card (landing, /pricing, onboarding). */
export const PLAN_FEATURES: Record<PlanId, string[]> = {
  free: [
    '2 resume analyses per month',
    'ATS score + missing keywords on each analysis',
    '5 job matches per month',
    'Career chatbot: 20 messages per month',
    '1 career roadmap',
    'Interview prep: 1 session per month',
    'Learning Hub: 3 saved notes',
    'Community support',
  ],
  pro: [
    '30 resume analyses per month',
    'Full ATS report: score, keywords, fixes, cover-letter suggestions',
    'Unlimited job matches with match score',
    'Career chatbot: 500 messages per month',
    'Unlimited roadmaps',
    'Interview prep: 20 sessions per month, all roles and difficulties',
    'Learning Hub: unlimited notes',
    'Priority support',
  ],
  premium: [
    'Everything in Pro, unlimited (fair use)',
    'Early access to new tools',
    'Priority support, fastest responses',
  ],
};

export const PLAN_BLURB: Record<PlanId, string> = {
  free: 'For getting started and seeing if CareerGPT fits how you job hunt.',
  pro: 'For an active job search: every tool with room to apply every week.',
  premium: 'For applying daily with interview prep, without worrying about limits.',
};

export const PLAN_CTA: Record<PlanId, string> = { free: 'Start free', pro: 'Upgrade to Pro', premium: 'Go Premium' };

export const PRICING_COPY = {
  heading: 'Simple plans for every stage of your career',
  subheading: 'Start free. Upgrade when your job search gets serious. Cancel anytime.',
  quarterlyNote: `or $${PLANS.pro.priceQuarterly} for 3 months — save ${QUARTERLY_SAVING_PCT}%`,
  footnote: 'Prices in USD. Cancel anytime from Settings. Your reports and roadmaps stay yours.',
};

/** CareerGPT is a portfolio project: checkout runs in Stripe TEST mode and never charges anyone. */
export const DEMO_CHECKOUT_NOTE = 'Demo checkout — test mode, no real charge';
export const DEMO_CHECKOUT_DETAIL = 'CareerGPT is a portfolio project. Paid plans use Stripe test mode, so no real money is ever taken. Use the test card 4242 4242 4242 4242 with any future date and any CVC.';

export const PRICING_FAQ: [string, string][] = [
  ['Is the free plan really free?', `Yes. ${PLANS.free.quotas.resumeAnalyses} resume analyses every month, no credit card required.`],
  ['What happens when I hit a limit?', "You can wait for next month's reset or upgrade to Pro. Your existing reports stay available either way."],
  ['Can I cancel anytime?', 'Yes, from Settings. You keep Pro until the end of the period you paid for.'],
  ['Which plan should I pick?', 'Applying to a few jobs: Free. Applying every week: Pro. Applying daily with interview prep: Premium.'],
];

export const QUOTA_LABEL: Record<QuotaKey, string> = {
  resumeAnalyses: 'resume analyses',
  jobMatches: 'job matches',
  chatMessages: 'chatbot messages',
  roadmaps: 'roadmaps',
  interviewSessions: 'interview sessions',
  notes: 'saved notes',
};
