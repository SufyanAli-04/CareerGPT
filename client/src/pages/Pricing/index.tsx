import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { stripeService, type BillingInterval } from '../../services/stripeService';
import { errorToast } from '../../utils/toast';
import PublicFrame from '../../components/Light/PublicFrame';
import { Spinner } from '../../components/Light/ui';
import {
  PLANS, PLAN_ORDER, PLAN_FEATURES, PLAN_BLURB, PLAN_CTA, PRICING_COPY, PRICING_FAQ, DEMO_CHECKOUT_NOTE, DEMO_CHECKOUT_DETAIL, normalizePlan, type PlanId,
} from '../../config/plans';

const RANK: Record<PlanId, number> = { free: 0, pro: 1, premium: 2 };

const Pricing: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const current: PlanId | null = user ? normalizePlan(user.plan) : null;

  const checkout = async (plan: 'pro' | 'premium', interval: BillingInterval) => {
    const key = `${plan}:${interval}`;
    setBusy(key);
    try {
      const res = await stripeService.createCheckoutSession(plan, interval);
      if (res.data?.url) {
        window.location.href = res.data.url;
        return;
      }
      throw new Error('No checkout URL');
    } catch (err: any) {
      errorToast(err?.response?.data?.message || err?.message || 'Could not start checkout. Please try again.');
      setBusy(null);
    }
  };

  const choose = (plan: PlanId, interval: BillingInterval = 'monthly') => {
    if (!user) { navigate('/signup'); return; }
    if (plan === 'free') { navigate('/dashboard'); return; }
    void checkout(plan, interval);
  };

  const buttonFor = (plan: PlanId) => {
    if (current === plan) return { label: 'Your current plan', disabled: true };
    if (current && RANK[current] > RANK[plan]) return { label: 'Included in your plan', disabled: true };
    return { label: PLAN_CTA[plan], disabled: false };
  };

  return (
    <PublicFrame>
      <div className="pricing-body">
        <h2>{PRICING_COPY.heading}</h2>
        <p className="lede">{PRICING_COPY.subheading}</p>
        <div className="price-grid">
          {PLAN_ORDER.map((id) => {
            const p = PLANS[id];
            const featured = id === 'pro';
            const b = buttonFor(id);
            const loading = busy === `${id}:monthly`;
            return (
              <div className={`price-card${featured ? ' featured' : ''}`} key={id}>
                <div className="plan-name">{p.name}{featured && <span className="pop">MOST POPULAR</span>}</div>
                <div className="amount">${p.priceMonthly} <span>{id === 'free' ? '/ forever' : '/ month'}</span></div>
                {id === 'pro' && <p className="hint" style={{ marginTop: -2, marginBottom: 8, color: 'var(--teal-dark)', fontWeight: 600 }}>{PRICING_COPY.quarterlyNote}</p>}
                <p className="for">{PLAN_BLURB[id]}</p>
                <ul>{PLAN_FEATURES[id].map((f) => <li key={f}>{f}</li>)}</ul>
                <button className={`btn${featured ? '' : ' ghost'}`} type="button" disabled={b.disabled || busy !== null} onClick={() => choose(id)}>
                  {loading && <Spinner />}{loading ? 'Please wait…' : b.label}
                </button>
                {id !== 'free' && !b.disabled && <p className="demo-tag">{DEMO_CHECKOUT_NOTE}</p>}
                {id === 'pro' && current !== 'pro' && current !== 'premium' && (
                  <button className="btn ghost" type="button" style={{ marginTop: 10 }} disabled={busy !== null} onClick={() => choose('pro', 'quarterly')}>
                    {busy === 'pro:quarterly' && <Spinner />}Pay ${PLANS.pro.priceQuarterly} for 3 months
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <p className="hint" style={{ marginTop: 22, textAlign: 'center', color: 'var(--faint)' }}>{PRICING_COPY.footnote}</p>
        <div className="demo-note" role="note"><b>{DEMO_CHECKOUT_NOTE}.</b> {DEMO_CHECKOUT_DETAIL}</div>
        <div className="faq">
          <h3>Questions</h3>
          {PRICING_FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </div>
    </PublicFrame>
  );
};

export default Pricing;
