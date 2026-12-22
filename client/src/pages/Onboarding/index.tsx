import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { stripeService } from '../../services/stripeService';
import { useLightPage } from '../../hooks/useLightPage';
import { Banner, Wordmark } from '../../components/Light';
import { PLANS, PLAN_ORDER, PLAN_FEATURES, PLAN_CTA, PRICING_COPY, DEMO_CHECKOUT_NOTE, type PlanId } from '../../config/plans';
import '../../styles/theme.css';

type Step = 'about' | 'plan';

const LEVELS = ['Student', 'Fresh graduate', '1–3 years', '3–7 years', '7+ years', 'Switching careers'];
const GOALS = ['First job', 'Switching roles', 'Interview prep', 'Remote work'];

// Same prices and quotas as every other pricing surface: see config/plans.ts.
const COMPACT_FEATURES: Record<PlanId, string[]> = {
  free: PLAN_FEATURES.free.slice(0, 3),
  pro: PLAN_FEATURES.pro.slice(0, 4),
  premium: PLAN_FEATURES.premium,
};

const Check = () => (
  <svg width="13" height="13" viewBox="0 0 12 12" fill="none"><path d="M2 6.5 4.8 9 10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

const Onboarding: React.FC = () => {
  useLightPage();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const reduce = useReducedMotion();

  const [step, setStep] = useState<Step>('about');
  const [dir, setDir] = useState<1 | -1>(1); // 1 = forward, -1 = back
  const [role, setRole] = useState(user?.targetRole || '');
  const [level, setLevel] = useState(user?.experienceLevel || '1–3 years');
  const [goals, setGoals] = useState<string[]>(user?.goals || []);
  const [roleError, setRoleError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Height of the active panel, so the wizard container animates between the two step heights.
  // A callback ref re-attaches the observer to whichever panel is currently mounted
  // (with AnimatePresence mode="wait" the incoming panel mounts after the outgoing one leaves).
  const [height, setHeight] = useState<number | 'auto'>('auto');
  const roRef = useRef<ResizeObserver | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    roRef.current = null;
    if (!el) return;
    setHeight(el.offsetHeight);
    roRef.current = new ResizeObserver(() => setHeight(el.offsetHeight));
    roRef.current.observe(el);
  }, []);
  useEffect(() => () => roRef.current?.disconnect(), []);

  // Move focus to the new step's heading (keyboard / screen reader users).
  useEffect(() => {
    const t = setTimeout(() => headingRef.current?.focus({ preventScroll: true }), reduce ? 0 : 420);
    return () => clearTimeout(t);
  }, [step, reduce]);

  const x = reduce ? 0 : 56;
  const variants = {
    enter: (d: number) => ({ opacity: 0, x: d * x }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: d * -x }),
  };

  const toggleGoal = (g: string) =>
    setGoals((cur) => (cur.includes(g) ? cur.filter((v) => v !== g) : [...cur, g]));

  const goPlan = async () => {
    if (!role.trim()) { setRoleError(true); return; }
    setRoleError(false);
    setError('');
    setSaving(true);
    try {
      const res = await authService.updateProfile({ targetRole: role.trim(), experienceLevel: level, goals });
      if (res.data?.user) updateUser(res.data.user);
    } catch {
      // Not fatal: they can set this later in Settings. Don't block onboarding on it.
    } finally {
      setSaving(false);
    }
    setDir(1);
    setStep('plan');
  };

  const goBack = () => { setDir(-1); setStep('about'); };

  const choosePlan = async (key: PlanId) => {
    if (pending) return;
    setError('');
    setPending(key);
    try {
      // Onboarding is finished the moment a plan is chosen, so it never shows again
      // (even if the user abandons checkout and comes back later).
      const res = await authService.updateProfile({ onboardingCompleted: true });
      if (res.data?.user) updateUser(res.data.user);
      sessionStorage.removeItem('just_signed_up');

      if (key === 'free') {
        navigate('/dashboard', { replace: true });
        return;
      }
      const co = await stripeService.createCheckoutSession(key, 'monthly');
      if (co.data?.url) {
        window.location.href = co.data.url;
        return;
      }
      throw new Error('No checkout URL');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not start that plan. Try again, or pick the free plan and upgrade later.');
      setPending(null);
    }
  };

  const progress = step === 'about' ? 66.6 : 100;
  const t = reduce ? { duration: 0 } : { duration: 0.42, ease: [0.22, 0.61, 0.36, 1] as const };

  return (
    <div className="ct">
      <div className="onboard onboard-page">
        <div className={`onboard-in${step === 'plan' ? ' wide' : ''}`}>
          <div className="onboard-top">
            <Wordmark />
            {user?.name && <span className="hello">Signed in as <b>{user.name}</b></span>}
          </div>

          <div className="steps">
            <div className="step done"><span className="n"><Check /></span>Account</div>
            <div className="step-line done" />
            <div className={`step ${step === 'about' ? 'now' : 'done'}`}>
              <span className="n">{step === 'about' ? '2' : <Check />}</span>About you
            </div>
            <div className={`step-line${step === 'plan' ? ' done' : ''}`} />
            <div className={`step${step === 'plan' ? ' now' : ''}`}><span className="n">3</span>Plan</div>
          </div>

          <div className="progress" role="progressbar" aria-label="Onboarding progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <motion.div className="progress-fill" initial={false} animate={{ width: `${progress}%` }} transition={t} />
          </div>

          <motion.div className="wizard" initial={false} animate={{ height }} transition={t}>
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              {step === 'about' ? (
                <motion.div key="about" ref={panelRef} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ ...t, duration: reduce ? 0 : 0.3 }}>
                  <h2 tabIndex={-1} ref={headingRef}>Tell us about you</h2>
                  <p className="sub">So your resume report and roadmap match the role you're aiming for. You can change this later in Settings.</p>

                  <div className="two-col">
                    <div className={`field${roleError ? ' invalid' : ''}`}>
                      <label htmlFor="target-role">Target role</label>
                      <input id="target-role" type="text" placeholder="e.g. Frontend Developer" value={role} onChange={(e) => { setRole(e.target.value); setRoleError(false); }} />
                      <p className="err">Enter the role you're aiming for.</p>
                    </div>
                    <div className="field">
                      <label htmlFor="exp-level">Experience level</label>
                      <select id="exp-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                        {LEVELS.map((l) => <option key={l}>{l}</option>)}
                      </select>
                    </div>
                  </div>

                  <span className="goal-label" id="goal-label">What are you working toward? <span>Pick any that fit</span></span>
                  <div className="goal-chips" role="group" aria-labelledby="goal-label">
                    {GOALS.map((g) => (
                      <button key={g} type="button" className="goal-chip" aria-pressed={goals.includes(g)} onClick={() => toggleGoal(g)}>{g}</button>
                    ))}
                  </div>

                  <button className="btn btn-primary" onClick={goPlan} disabled={saving}>
                    {saving ? <><span className="spinner" aria-hidden="true" />Saving…</> : 'Continue'}
                  </button>
                  <p className="continue-note">Next: choose a plan. The free plan needs no card.</p>
                </motion.div>
              ) : (
                <motion.div key="plan" ref={panelRef} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ ...t, duration: reduce ? 0 : 0.3 }}>
                  <button className="back-step" onClick={goBack} disabled={!!pending}>← Back</button>
                  <h2 tabIndex={-1} ref={headingRef}>Choose your plan</h2>
                  <p className="sub">Start free with 2 resume analyses a month. Upgrade when your job search gets serious. No card needed for the free plan.</p>
                  {error && <Banner kind="error">{error}</Banner>}
                  <div className="plans">
                    {PLAN_ORDER.map((id) => {
                      const p = PLANS[id];
                      const featured = id === 'pro';
                      return (
                        <div className={`plan${featured ? ' featured' : ''}`} key={id}>
                          {/* Every card reserves the badge row, so names, prices and buttons line up across cards */}
                          <span className="tag" style={featured ? undefined : { visibility: 'hidden' }} aria-hidden={!featured}>Most popular</span>
                          <span className="pname">{p.name}</span>
                          <span className="price">${p.priceMonthly}<span>{id === 'free' ? ' / forever' : ' / month'}</span></span>
                          {id === 'pro' && <span style={{ display: 'block', fontSize: 12.5, color: 'var(--teal-dark)', fontWeight: 600, margin: '-2px 0 8px' }}>{PRICING_COPY.quarterlyNote}</span>}
                          <ul>{COMPACT_FEATURES[id].map((f) => <li key={f}>{f}</li>)}</ul>
                          <div className="plan-foot">
                            <button
                              className={`btn ${featured ? 'btn-primary' : 'btn-outline'}`}
                              style={{ width: '100%' }}
                              disabled={!!pending}
                              onClick={() => choosePlan(id)}
                            >
                              {pending === id ? <><span className="spinner" aria-hidden="true" />Working…</> : PLAN_CTA[id]}
                            </button>
                            <span className="plan-foot-note">{id === 'free' ? 'No credit card required' : DEMO_CHECKOUT_NOTE}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="plan-note">Free takes you to your dashboard. Paid plans open secure checkout. You can change or cancel anytime in Settings.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
