import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { stripeService } from '../../services/stripeService';
import { successToast, errorToast } from '../../utils/toast';
import PublicFrame from '../../components/Light/PublicFrame';
import { Spinner } from '../../components/Light/ui';

const PLANS = [
  {
    key: 'Free Tier', name: 'Free', price: '$0', suffix: '/ forever', featured: false,
    blurb: 'For getting started and seeing if CareerGPT fits how you job hunt.',
    features: ['Basic resume scan and score', 'Limited ATS keyword suggestions', '3 job matches per week', '2 mock interview sessions per month', 'Starter career roadmap view', 'Community support'],
    cta: 'Start free',
  },
  {
    key: 'CareerGPT Advance', name: 'Advance', price: '$19', suffix: '/ month', featured: false,
    blurb: 'For regular job searching and interview practice.',
    features: ['AI resume score and ATS feedback', 'Job role matching suggestions', 'Basic mock interview practice', 'Career chatbot guidance', 'Roadmap for your target role', 'Progress tracking dashboard', 'Email support'],
    cta: 'Choose Advance',
  },
  {
    key: 'CareerGPT Pro', name: 'Pro', price: '$49', suffix: '/ month', featured: true,
    blurb: 'For an active search where you want every tool at full depth.',
    features: ['Everything in Advance', 'Advanced interview simulator (tech + HR)', 'Personalized weekly action roadmap', 'Role-based skill-gap analysis', 'Smart answer feedback and scoring', 'Priority job match recommendations', 'Priority support'],
    cta: 'Choose Pro',
  },
];

const FAQ = [
  ['Do I need a credit card for the free plan?', 'No. Sign up with your email and start using the tools. You only go to checkout if you choose a paid plan.'],
  ['How are paid plans billed?', 'Paid plans are billed monthly through Stripe\'s secure hosted checkout. We never see or store your card details.'],
  ['What happens to my data?', 'Your resume is used to generate your reports and job matches. Read the privacy page for exactly what we store.'],
  ['Something went wrong with my plan', 'Use the contact page and tell us which account and plan. We\'ll sort it out.'],
];

const Pricing: React.FC = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const handleSelectPlan = async (planKey: string) => {
    if (!user) {
      navigate('/signup');
      return;
    }
    if (user?.plan === planKey) {
      if (planKey === 'Free Tier') {
        navigate('/dashboard');
      } else {
        errorToast('Already in this plan!');
      }
      return;
    }
    setLoadingPlan(planKey);
    if (planKey === 'Free Tier') {
      try {
        const res = await authService.updateProfile({ plan: 'Free Tier' });
        updateUser(res.data.user);
        successToast('Free plan activated successfully! 🎉');
        navigate('/dashboard');
      } catch (err) {
        errorToast('Failed to update plan. Please try again.');
      } finally {
        setLoadingPlan(null);
      }
    } else {
      try {
        // Request the official Stripe hosted Checkout Session URL from the backend
        const res = await stripeService.createCheckoutSession(planKey);
        if (res.data && res.data.url) {
          successToast('Redirecting to secure Stripe Checkout... 🔒');
          // Redirect the browser directly to Stripe's hosted checkout page
          window.location.href = res.data.url;
        } else {
          throw new Error('Failed to get session URL');
        }
      } catch (err: any) {
        console.error(err);
        const errMsg = err?.response?.data?.message || err?.message || 'Checkout error';
        errorToast(errMsg);
        setLoadingPlan(null);
      }
    }
  };

  return (
    <PublicFrame>
      <div className="pricing-body">
        <h2>Start free. Upgrade when it's working.</h2>
        <p className="lede">Every plan includes the career chatbot and your career profile. Paid plans raise the limits and unlock deeper tools.</p>
        <div className="price-grid">
          {PLANS.map((p) => {
            const current = user?.plan === p.key;
            return (
              <div className={`price-card${p.featured ? ' featured' : ''}`} key={p.key}>
                <div className="plan-name">{p.name}{p.featured && <span className="pop">MOST POPULAR</span>}</div>
                <div className="amount">{p.price} <span>{p.suffix}</span></div>
                <p className="for">{p.blurb}</p>
                <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
                <button className={`btn${p.featured ? '' : ' ghost'}`} type="button" disabled={loadingPlan !== null} onClick={() => handleSelectPlan(p.key)}>
                  {loadingPlan === p.key && <Spinner />}
                  {loadingPlan === p.key ? 'Please wait…' : current ? 'Your current plan' : p.cta}
                </button>
              </div>
            );
          })}
        </div>
        <div className="faq">
          <h3>Questions</h3>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </div>
    </PublicFrame>
  );
};

export default Pricing;
