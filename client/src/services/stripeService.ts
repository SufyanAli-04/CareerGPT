import api from './api';

export type BillingInterval = 'monthly' | 'quarterly';

export const stripeService = {
  createCheckoutSession: (plan: 'pro' | 'premium', interval: BillingInterval = 'monthly') =>
    api.post('/stripe/create-checkout-session', { plan, interval }),

  verifyCheckoutSession: (sessionId: string) =>
    api.post('/stripe/verify-session', { sessionId }),

  createPortalSession: () => api.post('/stripe/create-portal-session'),
};
