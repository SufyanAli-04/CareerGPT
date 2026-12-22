import User, { IUser } from '../models/User';
import Roadmap from '../models/Roadmap';
import Notes from '../models/Notes';
import { MONTHLY_KEYS, PLANS, QuotaKey, advertisedLimit, normalizePlan, PlanId } from '../config/plans';

const addMonthsUTC = (d: Date, n: number): Date => {
  const r = new Date(d.getTime());
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + n);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
};

/** Start and end of the current monthly usage period, anchored to when the user's plan cycle began. */
export const currentPeriod = (user: IUser, now = new Date()): { start: Date; end: Date } => {
  const anchor = user.planStartedAt || user.createdAt || now;
  let i = 0;
  while (addMonthsUTC(anchor, i + 1) <= now && i < 1200) i++;
  return { start: addMonthsUTC(anchor, i), end: addMonthsUTC(anchor, i + 1) };
};

/** Reset the monthly counters if a new period has started. Returns the current counts. */
export const getMonthlyCounts = async (user: IUser): Promise<Record<string, number>> => {
  const { start } = currentPeriod(user);
  const stored = user.usage?.periodStart ? new Date(user.usage.periodStart).getTime() : 0;
  if (stored !== start.getTime()) {
    await User.updateOne(
      { _id: user._id },
      { $set: { 'usage.periodStart': start, 'usage.resumeAnalyses': 0, 'usage.jobMatches': 0, 'usage.chatMessages': 0, 'usage.interviewSessions': 0 } }
    );
    return { resumeAnalyses: 0, jobMatches: 0, chatMessages: 0, interviewSessions: 0 };
  }
  const u = user.usage || {};
  return {
    resumeAnalyses: u.resumeAnalyses || 0,
    jobMatches: u.jobMatches || 0,
    chatMessages: u.chatMessages || 0,
    interviewSessions: u.interviewSessions || 0,
  };
};

export const countTotal = async (user: IUser, key: QuotaKey): Promise<number> =>
  key === 'roadmaps' ? Roadmap.countDocuments({ user: user._id }) : Notes.countDocuments({ user: user._id });

export const getUsed = async (user: IUser, key: QuotaKey): Promise<number> => {
  if (MONTHLY_KEYS.includes(key)) return (await getMonthlyCounts(user))[key] || 0;
  return countTotal(user, key);
};

export const incrementUsage = (userId: any, key: QuotaKey) =>
  User.updateOne({ _id: userId }, { $inc: { [`usage.${key}`]: 1 } });

export interface UsageView {
  plan: PlanId;
  planName: string;
  priceMonthly: number;
  priceQuarterly: number | null;
  periodEnd: Date;
  planRenewsAt: Date | null;
  planCancelAtPeriodEnd: boolean;
  hasSubscription: boolean;
  paymentFailed: boolean;
  usage: Record<QuotaKey, { used: number; limit: number | null }>;
}

export const buildUsageView = async (user: IUser): Promise<UsageView> => {
  const plan = normalizePlan(user.plan);
  const keys: QuotaKey[] = ['resumeAnalyses', 'jobMatches', 'chatMessages', 'roadmaps', 'interviewSessions', 'notes'];
  const usage = {} as UsageView['usage'];
  for (const k of keys) {
    const lim = advertisedLimit(plan, k);
    usage[k] = { used: await getUsed(user, k), limit: Number.isFinite(lim) ? lim : null };
  }
  return {
    plan,
    planName: PLANS[plan].name,
    priceMonthly: PLANS[plan].priceMonthly,
    priceQuarterly: PLANS[plan].priceQuarterly,
    periodEnd: currentPeriod(user).end,
    planRenewsAt: user.planRenewsAt || null,
    planCancelAtPeriodEnd: !!user.planCancelAtPeriodEnd,
    hasSubscription: !!user.stripeSubscriptionId,
    paymentFailed: !!user.paymentFailedAt,
    usage,
  };
};
