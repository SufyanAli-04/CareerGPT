import React, { useEffect, useState } from 'react';
import { stripeService } from '../../services/stripeService';
import { PLANS, QUOTA_LABEL, DEMO_CHECKOUT_NOTE, normalizePlan, type PlanId, type QuotaKey } from '../../config/plans';
import { errorToast } from '../../utils/toast';
import { Spinner } from './ui';
import '../../styles/inner.css';

interface QuotaDetail {
  quota: QuotaKey;
  limit: number;
  plan: PlanId | string;
  message?: string;
}

const MONTHLY: QuotaKey[] = ['resumeAnalyses', 'jobMatches', 'chatMessages', 'interviewSessions'];

/**
 * Opens whenever the API answers QUOTA_EXCEEDED (see services/api.ts).
 * Never a dead end: it always offers a way forward (upgrade, or wait for the monthly reset).
 */
const UpgradeModal: React.FC = () => {
  const [detail, setDetail] = useState<QuotaDetail | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onQuota = (e: Event) => setDetail((e as CustomEvent<QuotaDetail>).detail);
    window.addEventListener('careergpt:quota-exceeded', onQuota);
    return () => window.removeEventListener('careergpt:quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    if (!detail) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDetail(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [detail]);

  if (!detail) return null;

  const plan = normalizePlan(String(detail.plan));
  const label = QUOTA_LABEL[detail.quota] || 'this feature';
  const monthly = MONTHLY.includes(detail.quota);
  const target: 'pro' | 'premium' | null = plan === 'free' ? 'pro' : plan === 'pro' ? 'premium' : null;

  const upgrade = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const res = await stripeService.createCheckoutSession(target, 'monthly');
      if (res.data?.url) window.location.href = res.data.url;
      else throw new Error('No checkout URL');
    } catch (err: any) {
      errorToast(err?.response?.data?.message || 'Could not start checkout. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="ip">
      <div className="modal-back show" role="dialog" aria-modal="true" aria-labelledby="upg-title" onClick={() => setDetail(null)}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <p className="mono" style={{ color: 'var(--teal-dark)', margin: '0 0 8px' }}>{PLANS[plan].name} plan limit</p>
          <h3 id="upg-title">
            {target
              ? `You've used all ${Number.isFinite(detail.limit) ? detail.limit : ''} ${label}`.replace(/\s+/g, ' ')
              : `You've reached the fair-use limit for ${label}`}
          </h3>
          <p>
            {target === 'pro' && (
              <>Pro is <b>${PLANS.pro.priceMonthly}/month</b> and raises this to {Number.isFinite(PLANS.pro.quotas[detail.quota]) ? PLANS.pro.quotas[detail.quota] : 'unlimited'} {label}
              {monthly ? ' a month' : ''}. {monthly ? 'Or wait for your limit to reset next month.' : 'Or delete an existing one to make room.'} Your existing reports stay available either way.</>
            )}
            {target === 'premium' && (
              <>Premium is <b>${PLANS.premium.priceMonthly}/month</b> and removes the caps on {label}. {monthly ? 'Or wait for your limit to reset next month.' : ''} Your existing work stays available either way.</>
            )}
            {!target && <>Please try again in a little while. Your existing work is untouched.</>}
          </p>
          {target && <p className="hint" style={{ marginTop: 10 }}>{DEMO_CHECKOUT_NOTE}.</p>}
          <div className="actions">
            <button className="btn ghost" type="button" onClick={() => setDetail(null)} autoFocus>{target ? 'Maybe later' : 'Got it'}</button>
            {target && (
              <button className="btn" type="button" onClick={upgrade} disabled={busy}>
                {busy && <Spinner />}{target === 'pro' ? 'Upgrade to Pro' : 'Go Premium'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;
