import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { resumeService } from '../../services/resumeService';
import { extractInitials } from '../../utils/helpers';
import AppShell from '../../components/Light/AppShell';
import { Spinner } from '../../components/Light/ui';
import { usageService, type UsageResponse } from '../../services/usageService';
import { stripeService } from '../../services/stripeService';
import { PLANS, DEMO_CHECKOUT_NOTE, normalizePlan, type QuotaKey } from '../../config/plans';

const EXPERIENCE = ['Student / fresh graduate', '1-2 years', '3-5 years', '5+ years'];
const GOALS = ['First job', 'Remote work', 'Interview prep', 'Career switch', 'Promotion'];

const USAGE_ROWS: QuotaKey[] = ['resumeAnalyses', 'jobMatches', 'chatMessages', 'interviewSessions', 'roadmaps', 'notes'];
const USAGE_NAME: Record<QuotaKey, string> = {
  resumeAnalyses: 'Resume analyses', jobMatches: 'Job matches', chatMessages: 'Chatbot messages',
  interviewSessions: 'Interview sessions', roadmaps: 'Roadmaps', notes: 'Saved notes',
};
const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';

const Profile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const isSettings = location.pathname === '/settings';

  const [form, setForm] = useState({
    firstName: '', lastName: '', phoneNumber: '', dateOfBirth: '', country: '', city: '', postalCode: '',
    targetRole: '', experienceLevel: '', goal: '',
  });
  const [saving, setSaving] = useState(false);
  const [skills, setSkills] = useState<string[] | null>(null);
  const [skillsError, setSkillsError] = useState(false);
  const [skillsTick, setSkillsTick] = useState(0);
  const [skillInput, setSkillInput] = useState('');
  const [skillsSaving, setSkillsSaving] = useState(false);
  const [resumeMeta, setResumeMeta] = useState<{ name: string; date: string; score?: number } | null>(null);

  useEffect(() => {
    if (!user) return;
    const [fallbackFirst = '', ...rest] = (user.name || '').trim().split(/\s+/);
    setForm({
      firstName: user.firstName || fallbackFirst, lastName: user.lastName || rest.join(' '), phoneNumber: user.phoneNumber || '',
      dateOfBirth: user.dateOfBirth || '', country: user.country || '', city: user.city || '', postalCode: user.postalCode || '',
      targetRole: user.targetRole || '', experienceLevel: user.experienceLevel || '', goal: user.goals?.[0] || '',
    });
  }, [user]);

  useEffect(() => {
    if (isSettings) return;
    setSkillsError(false);
    resumeService.getAll()
      .then((r) => {
        const latest = r.data?.resumes?.[0];
        setSkills(latest?.aiAnalysis?.skills || []);
        if (latest) setResumeMeta({ name: latest.fileName, date: new Date(latest.createdAt).toLocaleDateString(), score: latest.aiAnalysis?.overallScore });
      })
      .catch(() => { setSkills([]); setSkillsError(true); });
  }, [isSettings, skillsTick]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim()) { toast.error('First name is required'); return; }
    setSaving(true);
    try {
      const { goal, ...rest } = form;
      const res = await authService.updateProfile({
        ...rest,
        name: `${form.firstName} ${form.lastName}`.trim() || user?.name,
        goals: goal ? [goal] : [],
      });
      if (res.data.success) { updateUser(res.data.user); toast.success('Profile saved!'); }
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const onAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Image size must be less than 2MB'); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await authService.updateProfile({ avatar: reader.result as string });
        if (res.data.success) { updateUser(res.data.user); toast.success('Profile picture updated!'); }
      } catch { toast.error('Failed to upload profile picture'); }
    };
    reader.readAsDataURL(file);
  };

  const persistSkills = async (next: string[]) => {
    const prev = skills;
    setSkills(next);
    setSkillsSaving(true);
    try { await resumeService.updateSkills(next); }
    catch (err: any) { setSkills(prev); toast.error(err?.response?.data?.message || 'Could not update skills'); }
    finally { setSkillsSaving(false); }
  };
  const addSkill = () => {
    const v = skillInput.trim();
    if (!v || !skills) return;
    if (skills.some((s) => s.toLowerCase() === v.toLowerCase())) { setSkillInput(''); return; }
    setSkillInput('');
    persistSkills([...skills, v]);
  };

  const plan = normalizePlan(user?.plan);
  const cfg = PLANS[plan];
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [usageError, setUsageError] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  useEffect(() => {
    if (!isSettings) return;
    usageService.get().then((r) => setUsage(r.data)).catch(() => setUsageError(true));
  }, [isSettings]);
  const openPortal = async () => {
    setPortalBusy(true);
    try {
      const r = await stripeService.createPortalSession();
      if (r.data?.url) { window.location.href = r.data.url; return; }
      throw new Error('No portal URL');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not open billing. Please try again.');
      setPortalBusy(false);
    }
  };
  const place = [user?.city, user?.country].filter(Boolean).join(', ');
  const avatar = user?.avatar ? <img src={user.avatar} alt="Your profile" /> : (user ? extractInitials(user.name) : '');

  if (isSettings) {
    return (
      <AppShell>
        <div className="page-wide">
        <div className="main-head"><div><h2>Settings</h2><p>Your plan and account details.</p></div></div>
        <div className="split">
          <div className="card plan-card span2">
            <div style={{ flex: 1, minWidth: 230 }}>
              <div className="row-between" style={{ justifyContent: 'flex-start', gap: 11 }}>
                <h3 style={{ margin: 0 }}>Subscription</h3>
                <span className="plan-badge">{cfg.name.toUpperCase()}</span>
              </div>
              <p className="hint" style={{ marginTop: 7 }}>
                {plan === 'free'
                  ? 'Free plan, $0 forever. No card on file, nothing to cancel.'
                  : `${cfg.name} plan, $${cfg.priceMonthly} per month.`}
                {plan !== 'free' && usage?.planRenewsAt && (
                  <> {usage.planCancelAtPeriodEnd
                    ? `Cancelled. You keep ${cfg.name} until ${fmtDate(usage.planRenewsAt)}.`
                    : `Renews on ${fmtDate(usage.planRenewsAt)}.`}</>
                )}
              </p>
              <p className="hint" style={{ marginTop: 6 }}>{DEMO_CHECKOUT_NOTE}.</p>
              {usage?.paymentFailed && (
                <p className="hint" style={{ marginTop: 8, color: '#a3321f', fontWeight: 600 }}>
                  Your last payment failed. Update your card in billing to keep {cfg.name}, or it will move to Free.
                </p>
              )}
            </div>
            {plan === 'free' && <button className="btn" type="button" onClick={() => navigate('/pricing')}>Upgrade to Pro</button>}
            {plan === 'pro' && (
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn ghost" type="button" onClick={openPortal} disabled={portalBusy}>{portalBusy && <Spinner />}Manage or cancel</button>
                <button className="btn" type="button" onClick={() => navigate('/pricing')}>Go Premium</button>
              </div>
            )}
            {plan === 'premium' && (
              <button className="btn ghost" type="button" onClick={openPortal} disabled={portalBusy}>{portalBusy && <Spinner />}Manage or cancel</button>
            )}
          </div>
          <div className="card">
            <h3>Usage</h3>
            <p className="hint" style={{ marginBottom: 12 }}>
              {plan === 'free' ? 'Monthly limits reset on your signup date.' : 'Monthly limits reset each billing month.'}
              {usage?.periodEnd && <> Next reset: {fmtDate(usage.periodEnd)}.</>}
            </p>
            {usageError && <p className="hint">Usage couldn't be loaded right now.</p>}
            {!usage && !usageError && <p className="hint">Loading usage…</p>}
            {usage && USAGE_ROWS.map((k) => {
              const u = usage.usage[k];
              const unlimited = u.limit === null;
              const pct = unlimited || !u.limit ? 0 : Math.min(100, Math.round((u.used / u.limit) * 100));
              return (
                <div className="set-row usage-row" key={k}>
                  <div className="row-between"><b>{USAGE_NAME[k]}</b><em>{unlimited ? `${u.used} used · unlimited` : `${u.used} of ${u.limit}`}</em></div>
                  {!unlimited && <div className="usage-bar"><i style={{ width: `${pct}%` }} /></div>}
                </div>
              );
            })}
          </div>
          <div className="col">
          <div className="card">
            <h3>Account</h3>
            <div className="set-row"><div className="grow"><b>Email</b><span className="wrap-any" title={user?.email}>{user?.email}</span></div></div>
            <div className="set-row"><div className="grow"><b>Name</b><span className="wrap-any" title={user?.name}>{user?.name}</span></div><button className="btn ghost small" type="button" onClick={() => navigate('/profile')}>Edit in profile</button></div>
          </div>
          <div className="card">
            <h3>Support</h3>
            <p className="hint">Need help? Email us and we'll reply within 2 business days. Changing your password or deleting your account isn't available in the app yet, so email us for either and we'll do it for you.</p>
            <a className="btn ghost" style={{ marginTop: 14 }} href="mailto:admin@careergpt.ai?subject=CareerGPT%20account%20request">Email us</a>
          </div>
          </div>
        </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="page-wide">
      <div className="main-head"><div><h2>My Profile</h2><p>This is what CareerGPT uses to match jobs and build your roadmap. Keep it current.</p></div></div>
      <div className="stack">
        <div className="card">
          <div className="profile-top">
            <span className="avatar">{avatar}</span>
            <div style={{ flex: 1, minWidth: 200 }}>
              <h3 className="row" style={{ gap: 10, flexWrap: 'wrap' }}>{user?.name || 'Loading…'}{user && <span className="plan-badge">{cfg.name.toUpperCase()}</span>}</h3>
              <p>{[user?.targetRole, place].filter(Boolean).join(' · ') || 'Add your details below'}</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onAvatar} />
            <button className="btn ghost small" type="button" onClick={() => fileRef.current?.click()}>Change photo</button>
          </div>
        </div>

        <form onSubmit={saveProfile}>
          <div className="split">
            <div className="card">
              <h3>Personal Details</h3>
              <p className="hint" style={{ marginBottom: 18 }}>Your name and contact details. Email is your sign-in and can't be changed here.</p>
              <div className="grid2">
                <div className="field"><label htmlFor="pf-first">First name</label><input className="input" id="pf-first" value={form.firstName} onChange={set('firstName')} /></div>
                <div className="field"><label htmlFor="pf-last">Last name</label><input className="input" id="pf-last" value={form.lastName} onChange={set('lastName')} /></div>
                <div className="field"><label htmlFor="pf-email">Email</label><input className="input" id="pf-email" value={user?.email || ''} title={user?.email} readOnly /></div>
                <div className="field"><label htmlFor="pf-phone">Phone <span className="opt">(optional)</span></label><input className="input" id="pf-phone" value={form.phoneNumber} onChange={set('phoneNumber')} /></div>
                <div className="field"><label htmlFor="pf-country">Country</label><input className="input" id="pf-country" value={form.country} onChange={set('country')} /></div>
                <div className="field"><label htmlFor="pf-city">City</label><input className="input" id="pf-city" value={form.city} onChange={set('city')} /></div>
              </div>
            </div>

            <div className="card">
              <h3>Professional Information</h3>
              <p className="hint" style={{ marginBottom: 18 }}>Set during onboarding. Change it here any time.</p>
              <div className="grid2">
                <div className="field"><label htmlFor="pf-role">Target role</label><input className="input" id="pf-role" value={form.targetRole} onChange={set('targetRole')} placeholder="e.g. Frontend Developer" /></div>
                <div className="field"><label htmlFor="pf-exp">Experience level</label>
                  <select className="input" id="pf-exp" value={form.experienceLevel} onChange={set('experienceLevel')}>
                    <option value="">Not set</option>
                    {EXPERIENCE.map((x) => <option key={x}>{x}</option>)}
                    {form.experienceLevel && !EXPERIENCE.includes(form.experienceLevel) && <option>{form.experienceLevel}</option>}
                  </select></div>
                <div className="field"><label htmlFor="pf-goal">Main goal</label>
                  <select className="input" id="pf-goal" value={form.goal} onChange={set('goal')}>
                    <option value="">Not set</option>
                    {GOALS.map((x) => <option key={x}>{x}</option>)}
                    {form.goal && !GOALS.includes(form.goal) && <option>{form.goal}</option>}
                  </select></div>
              </div>
            </div>

            <div className="row-between span2">
              <span style={{ color: 'var(--faint)', fontSize: 13 }}>Changes save to your account.</span>
              <button className="btn" type="submit" disabled={saving}>{saving && <Spinner />}{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </form>

        <div className="card">
          <h3>Skills &amp; Resume</h3>
          <p className="hint" style={{ marginBottom: 14 }}>Job matching reads these skills. Remove anything you can't back up in an interview. Changes apply to your latest analyzed resume.</p>
          {skills === null ? (
            <div className="skel short" />
          ) : skillsError ? (
            <div><p className="hint">Couldn't load your skills.</p><button className="btn ghost small" type="button" style={{ marginTop: 8 }} onClick={() => { setSkills(null); setSkillsTick((n) => n + 1); }}>Retry</button></div>
          ) : skills.length === 0 ? (
            <p className="hint">No skills yet. Analyze a resume and we'll fill these in.</p>
          ) : (
            <div className="chips" style={{ marginBottom: 14 }}>
              {skills.map((s) => (
                <span className="chip ok" key={s}>{s}<button type="button" className="chip-x" aria-label={`Remove ${s}`} disabled={skillsSaving} onClick={() => persistSkills(skills.filter((x) => x !== s))}>×</button></span>
              ))}
            </div>
          )}
          {skills !== null && skills.length > 0 || resumeMeta ? (
            <div className="add-skill">
              <input className="input" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }} placeholder="Add a skill, e.g. GraphQL" aria-label="Add a skill" />
              <button className="btn ghost" type="button" onClick={addSkill} disabled={skillsSaving}>Add skill</button>
            </div>
          ) : null}
          <div className="resume-row" style={{ marginTop: 18 }}>
            <div className="grow">
              <b>{resumeMeta ? resumeMeta.name : 'No resume yet'}</b>
              <span>{resumeMeta ? `Uploaded ${resumeMeta.date}${resumeMeta.score !== undefined ? ` · score ${resumeMeta.score}` : ''}` : 'Upload one in the Resume Analyzer'}</span>
            </div>
            <button className="btn ghost small" type="button" onClick={() => navigate('/resume')}>{resumeMeta ? 'Re-analyze' : 'Analyze resume'}</button>
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  );
};

export default Profile;
