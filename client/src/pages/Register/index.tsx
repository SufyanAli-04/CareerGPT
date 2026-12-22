import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLightPage } from '../../hooks/useLightPage';
import { AuthShell, Banner, PasswordInput, SampleReport } from '../../components/Light';
import '../../styles/theme.css';

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'terms', string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GUEST_EMAIL = 'guest@careergpt.com';
const GUEST_PASSWORD = 'google_oauth_mock_password_123!';

const strengthOf = (pw: string) => {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s;
};
const STRENGTH_HINT = ['Use 8+ characters with a mix of letters and numbers.', 'Weak. Add more characters.', 'Fair. Add numbers or capitals.', 'Good.', 'Strong.'];

const Register: React.FC = () => {
  useLightPage();
  const { register, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [banner, setBanner] = useState<{ text: React.ReactNode } | null>(null);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const busy = useRef(false);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const strength = strengthOf(form.password);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = 'Enter your full name.';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.';
    if (form.confirm !== form.password || !form.confirm) e.confirm = "Passwords don't match.";
    if (!agreed) e.terms = 'Accept the terms to continue.';
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy.current) return;
    setBanner(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    busy.current = true;
    setLoading(true);
    try {
      sessionStorage.setItem('just_signed_up', 'true');
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/onboarding');
    } catch (err: any) {
      sessionStorage.removeItem('just_signed_up');
      const msg = err?.response?.data?.message;
      const text = typeof msg === 'string' ? msg : 'Something went wrong creating your account. Try again.';
      if (/already|exist/i.test(text)) {
        setBanner({ text: <>An account with this email already exists. <Link to="/login">Sign in instead</Link>.</> });
      } else {
        setBanner({ text });
      }
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    if (busy.current) return;
    busy.current = true;
    setGuestLoading(true);
    setBanner(null);
    try {
      sessionStorage.removeItem('just_signed_up');
      try {
        await register('Guest User', GUEST_EMAIL, GUEST_PASSWORD, 'Guest');
        navigate('/resume');
      } catch {
        const u = await login(GUEST_EMAIL, GUEST_PASSWORD);
        navigate(u?.userRole === 'Admin' ? '/admin/dashboard' : u?.userRole === 'Guest' ? '/resume' : '/dashboard');
      }
    } catch (err: any) {
      setBanner({ text: err?.response?.data?.message || 'Could not start guest mode. Try again.' });
    } finally {
      busy.current = false;
      setGuestLoading(false);
    }
  };

  const f = (k: keyof Errors) => `field${errors[k] ? ' invalid' : ''}`;

  return (
    <AuthShell
      heading="Know exactly why your resume isn't getting interviews."
      lede="Upload your resume, pick a target role, and get a scored report: what matches, what's missing, and what to fix first."
      report={<SampleReport title="Resume score" role="Sample report · Frontend Developer" />}
      assurances={['Free first analysis', 'No credit card required', 'Delete your data anytime']}
    >
      <h2>Create your account</h2>
      <p className="sub">Start with a free resume analysis. It takes about two minutes.</p>
      {banner && <Banner kind="error">{banner.text}</Banner>}
      <form onSubmit={handleSubmit} noValidate>
        <div className={f('name')}>
          <label htmlFor="reg-name">Full name</label>
          <input type="text" id="reg-name" autoComplete="name" placeholder="e.g. Sufyan Ali" value={form.name} onChange={(e) => set('name')(e.target.value)} />
          <p className="err">{errors.name}</p>
        </div>
        <div className={f('email')}>
          <label htmlFor="reg-email">Email</label>
          <input type="email" id="reg-email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => set('email')(e.target.value)} />
          <p className="err">{errors.email}</p>
        </div>
        <div className={f('password')}>
          <label htmlFor="reg-pass">Password</label>
          <PasswordInput id="reg-pass" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} />
          <div className="strength" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} className={i < strength ? `on${strength <= 1 ? ' weak' : ''}` : ''} />
            ))}
          </div>
          <p className="hint">{form.password ? STRENGTH_HINT[strength] : STRENGTH_HINT[0]}</p>
          <p className="err">{errors.password}</p>
        </div>
        <div className={f('confirm')}>
          <label htmlFor="reg-confirm">Confirm password</label>
          <PasswordInput id="reg-confirm" autoComplete="new-password" placeholder="Repeat your password" value={form.confirm} onChange={set('confirm')} />
          <p className="err">{errors.confirm}</p>
        </div>
        <label className={`terms${errors.terms ? ' invalid' : ''}`}>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>
            I agree to the <Link className="link" to="/terms" target="_blank">Terms of Service</Link> and{' '}
            <Link className="link" to="/privacy" target="_blank">Privacy Policy</Link>.
          </span>
        </label>
        <button type="submit" className="btn btn-primary" disabled={loading || guestLoading}>
          {loading ? <><span className="spinner" aria-hidden="true" />Creating account…</> : 'Create account'}
        </button>
      </form>
      <div className="divider">or</div>
      <button type="button" className="btn btn-ghost" onClick={handleGuest} disabled={loading || guestLoading}>
        {guestLoading ? <><span className="spinner" aria-hidden="true" />Starting guest mode…</> : 'Continue as guest'}
      </button>
      <p className="guest-note">Guest mode runs one analysis. Nothing is saved.</p>
      <p className="switch-line">Already have an account? <Link className="link" to="/login">Sign in</Link></p>
    </AuthShell>
  );
};

export default Register;
