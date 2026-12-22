import { Response, NextFunction } from 'express';
import { AuthRequest } from './authMiddleware';
import { MONTHLY_KEYS, QuotaKey, PLANS, enforcedLimit, normalizePlan } from '../config/plans';
import { getUsed, incrementUsage } from '../services/usageService';

const LABEL: Record<QuotaKey, string> = {
  resumeAnalyses: 'resume analyses',
  jobMatches: 'job matches',
  chatMessages: 'chatbot messages',
  roadmaps: 'roadmaps',
  interviewSessions: 'interview sessions',
  notes: 'saved notes',
};

/**
 * Enforces a plan quota on the server (the UI alone can be bypassed).
 * Over the limit -> 402 { code: 'QUOTA_EXCEEDED' } which the frontend turns into the upgrade modal.
 * Monthly quotas are counted only after the request succeeds.
 */
export const enforceQuota = (key: QuotaKey) => async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user;
    if (!user || user.userRole === 'Admin') return next();

    const plan = normalizePlan(user.plan);
    const limit = enforcedLimit(plan, key);
    const used = await getUsed(user, key);

    if (used >= limit) {
      const fairUse = plan === 'premium';
      res.status(fairUse ? 429 : 402).json({
        success: false,
        code: 'QUOTA_EXCEEDED',
        quota: key,
        quotaLabel: LABEL[key],
        limit,
        used,
        plan,
        message: fairUse
          ? `You've reached the fair-use limit for ${LABEL[key]}. Please try again later.`
          : `You've used all ${limit} ${LABEL[key]} on the ${PLANS[plan].name} plan.`,
      });
      return;
    }

    if (MONTHLY_KEYS.includes(key)) {
      res.on('finish', () => {
        if (res.statusCode < 400) void incrementUsage(user._id, key).catch((e) => console.error('usage increment failed', e));
      });
    }
    next();
  } catch (err) {
    console.error('Quota check failed:', err);
    next(); // never block a user because the counter failed
  }
};
