import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { setAuthToken } from '../../utils/auth';
import { extractInitials } from '../../utils/helpers';
import { AdminHead, AIcon, ConfirmDialog, type ConfirmState, Pill } from '../../components/Light/AdminUI';
import { errorToast, successToast } from '../../utils/toast';

const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '—');
const fmtDateTime = (d?: string) =>
  d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

/** A plain description of this browser, e.g. "Chrome on Windows". */
const describeDevice = () => {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'this device';
  return `${browser} on ${os}`;
};

const strength = (pw: string): { level: 0 | 1 | 2 | 3; label: string } => {
  if (!pw) return { level: 0, label: 'Use at least 8 characters. A mix of letters, numbers and symbols is stronger.' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length < 8) return { level: 1, label: 'Too short. Use at least 8 characters.' };
  if (score <= 2) return { level: 1, label: 'Weak. Add numbers, capitals or symbols.' };
  if (score <= 3) return { level: 2, label: 'Okay. A longer password would be stronger.' };
  return { level: 3, label: 'Strong password.' };
};

const PasswordField: React.FC<{ id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string; hint?: string }> = ({
  id, label, value, onChange, autoComplete, error, hint,
}) => {
  const [show, setShow] = useState(false);
  return (
    <div className="adm-field full">
      <label htmlFor={id}>{label}</label>
      <div className="adm-pw">
        <input id={id} className="adm-input" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
        <button type="button" className="adm-pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show}>
          <AIcon name={show ? 'eye-off' : 'eye'} size={17} />
        </button>
      </div>
      {error ? <span className="adm-field-err" id={`${id}-err`} role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
};

const AdminAccount: React.FC = () => {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  // ── identity ──
  const base = useMemo(() => {
    const [first = '', ...rest] = (user?.name || '').trim().split(/\s+/);
    return { name: user?.name || '', phone: user?.phoneNumber || '', city: user?.city || '', country: user?.country || '', first, last: rest.join(' ') };
  }, [user]);
  const [name, setName] = useState(base.name);
  const [phone, setPhone] = useState(base.phone);
  const [city, setCity] = useState(base.city);
  const [country, setCountry] = useState(base.country);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState('');
  useEffect(() => { setName(base.name); setPhone(base.phone); setCity(base.city); setCountry(base.country); }, [base]);
  const dirty = name !== base.name || phone !== base.phone || city !== base.city || country !== base.country;

  const [memberSince, setMemberSince] = useState<string | undefined>(user?.createdAt);
  const [lastLogin, setLastLogin] = useState<string | undefined>(user?.lastLoginAt);
  useEffect(() => {
    authService.getMe().then((r) => { setMemberSince(r.data.user?.createdAt); setLastLogin(r.data.user?.lastLoginAt); }).catch(() => undefined);
  }, []);

  const discard = () => { setName(base.name); setPhone(base.phone); setCity(base.city); setCountry(base.country); setNameError(''); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setNameError('Enter your name.'); return; }
    setNameError('');
    setSaving(true);
    try {
      const [first = '', ...rest] = name.trim().split(/\s+/);
      const res = await authService.updateProfile({ name: name.trim(), firstName: first, lastName: rest.join(' '), phoneNumber: phone.trim(), city: city.trim(), country: country.trim() });
      if (res.data.success) { updateUser({ ...user!, ...res.data.user }); successToast('Account details saved.'); }
    } catch (err: any) {
      errorToast(err?.response?.data?.message || 'Could not save your details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ── password ──
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [errs, setErrs] = useState<{ current?: string; next?: string; again?: string; form?: string }>({});
  const [pwBusy, setPwBusy] = useState(false);
  const [pwDone, setPwDone] = useState(false);
  const st = strength(next);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwDone(false);
    const v: typeof errs = {};
    if (!current) v.current = 'Enter your current password.';
    if (next.length < 8) v.next = 'The new password must be at least 8 characters.';
    else if (next === current) v.next = 'Choose a password that is different from the current one.';
    if (again !== next) v.again = 'The two passwords do not match.';
    setErrs(v);
    if (Object.keys(v).length) return;
    setPwBusy(true);
    try {
      const res = await authService.changePassword({ currentPassword: current, newPassword: next });
      setAuthToken(res.data.token, res.data.refreshToken); // keeps this device signed in; every other device is signed out
      setCurrent(''); setNext(''); setAgain('');
      setPwDone(true);
      successToast('Password updated.');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not change the password. Please try again.';
      setErrs(/current password/i.test(msg) ? { current: msg } : { form: msg });
    } finally {
      setPwBusy(false);
    }
  };

  // ── sessions ──
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [busy, setBusy] = useState(false);
  const signOutEverywhere = () => setConfirm({
    title: 'Sign out everywhere?',
    text: 'Every device signed in to this admin account, including this one, will be signed out. You will need to sign in again.',
    yes: 'Sign out everywhere', icon: 'lock',
    onYes: async () => {
      setBusy(true);
      try {
        await authService.logoutAll();
        logout();
        navigate('/login', { replace: true, state: { signedOut: true } });
      } catch {
        errorToast('Could not sign out everywhere. Please try again.');
        setBusy(false);
      }
    },
  });

  return (
    <div>
      <AdminHead title="Account" text="Your admin identity and sign-in security." />

      <div className="adm-acct-grid">
        <form className="card adm-panel adm-acct-identity" onSubmit={save} noValidate>
          <div className="adm-acct-top">
            <span className="adm-acct-avatar">{user?.avatar ? <img src={user.avatar} alt="" /> : extractInitials(user?.name || 'Admin')}</span>
            <div>
              <h2>{base.name || 'Admin'}</h2>
              <div className="adm-acct-meta"><Pill tone="amber">Admin</Pill><span>Member since {fmtDate(memberSince)}</span></div>
            </div>
          </div>
          <div className="adm-form-grid">
            <div className="adm-field full">
              <label htmlFor="ac-name">Full name</label>
              <input id="ac-name" className="adm-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!nameError} />
              {nameError && <span className="adm-field-err" role="alert">{nameError}</span>}
            </div>
            <div className="adm-field full">
              <label htmlFor="ac-email">Email</label>
              <input id="ac-email" className="adm-input" value={user?.email || ''} readOnly title={user?.email} />
              <span className="hint">This is your sign-in. It can’t be changed here.</span>
            </div>
            <div className="adm-field full">
              <label htmlFor="ac-phone">Phone <span className="adm-opt">(optional)</span></label>
              <input id="ac-phone" className="adm-input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
            </div>
            <div className="adm-field">
              <label htmlFor="ac-city">City <span className="adm-opt">(optional)</span></label>
              <input id="ac-city" className="adm-input" value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
            </div>
            <div className="adm-field">
              <label htmlFor="ac-country">Country <span className="adm-opt">(optional)</span></label>
              <input id="ac-country" className="adm-input" value={country} onChange={(e) => setCountry(e.target.value)} autoComplete="country-name" />
            </div>
          </div>
          {dirty && (
            <div className="adm-dirty-bar" role="group" aria-label="Unsaved changes">
              <span>You have unsaved changes.</span>
              <button type="button" className="btn ghost" onClick={discard} disabled={saving}>Discard</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          )}
        </form>

        <div className="adm-acct-side">
          <form className="card adm-panel" onSubmit={changePassword} noValidate>
            <h2>Change password</h2>
            <p className="sub">Changing it signs out every other device.</p>
            <div className="adm-form-grid">
              <PasswordField id="pw-current" label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" error={errs.current} />
              <PasswordField id="pw-new" label="New password" value={next} onChange={setNext} autoComplete="new-password" error={errs.next} />
              <div className="adm-field full adm-strength" aria-live="polite">
                <div className={`adm-meter lvl${st.level}`}><i /><i /><i /></div>
                <span className="hint">{st.label}</span>
              </div>
              <PasswordField id="pw-again" label="Confirm new password" value={again} onChange={setAgain} autoComplete="new-password" error={errs.again} />
            </div>
            {errs.form && <p className="adm-form-err" role="alert">{errs.form}</p>}
            {pwDone && <p className="adm-form-ok" role="status"><AIcon name="check" size={16} />Password updated. Other devices were signed out.</p>}
            <div className="adm-panel-foot"><button type="submit" className="btn" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button></div>
          </form>

          <div className="card adm-panel">
            <h2>Sessions</h2>
            <p className="sub">Where you are signed in right now.</p>
            <div className="adm-session">
              <span className="adm-session-ic"><AIcon name="monitor" size={19} /></span>
              <div className="adm-session-txt"><b>{describeDevice()}</b><span>Signed in {fmtDateTime(lastLogin)}</span></div>
              <Pill tone="green" dot>This device</Pill>
            </div>
            <div className="adm-panel-foot">
              <button type="button" className="btn ghost" onClick={signOutEverywhere}><AIcon name="lock" size={16} />Sign out everywhere</button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog state={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => confirm && confirm.onYes()} />
    </div>
  );
};

export default AdminAccount;
