import api from './api';
import type { PlanId, QuotaKey } from '../config/plans';

export interface UsageResponse {
  plan: PlanId;
  planName: string;
  priceMonthly: number;
  priceQuarterly: number | null;
  periodEnd: string;
  planRenewsAt: string | null;
  planCancelAtPeriodEnd: boolean;
  hasSubscription: boolean;
  paymentFailed: boolean;
  usage: Record<QuotaKey, { used: number; limit: number | null }>;
}

export const usageService = {
  get: () => api.get<UsageResponse & { success: boolean }>('/usage'),
};
