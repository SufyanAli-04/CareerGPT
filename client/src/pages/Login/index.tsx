import React, { useRef, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLightPage } from '../../hooks/useLightPage';
import { AuthShell, Banner, PasswordInput, SampleReport } from '../../components/Light';
import '../../styles/theme.css';
import { preloadDashboard } from '../../routes/preload';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Login: React.FC = () => {
  useLightPage();
  useEffect(() => {
    const idle = (window as any).requestIdleCallback as undefined | ((cb: () => void) => number);
    const t = idle ? idle(preloadDashboard) : window.setTimeout(preloadDashboard, 800);
    return () => { if (!idle) window.clearTimeout(t); };
  }, []);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const signedOut = (location.state as { signedOut?: boolean } | null)?.signedOut;
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy.current) return;
    setError('');
    const e: typeof errors = {};
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!form.password) e.password = 'Enter your password.';
    setErrors(e);
    if (Object.keys(e).length) return;

    busy.current = true;
    setLoading(true);
    try {
      const user = await login(form.email.trim(), form.password);
      navigate(user?.userRole === 'Admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message;
      // Never reveal whether the email or the password was wrong.
      if (status === 400 || status === 401 || status === 404) {
        setError('Invalid email or password. Check both and try again.');
      } else {
        setError(typeof msg === 'string' ? msg : 'Could not sign in right now. Try again in a moment.');
      }
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthShell
      heading="Pick up where your last report left off."
      lede="Your analyses, roadmap, and interview practice are saved to your account."
      report={
        <SampleReport
          title="Last resume score"
          role="Sample report · Frontend Developer"
          chipLabel="Next fixes"
          chips={['Add TypeScript', 'Add REST APIs', 'Impact bullets ✓']}
        />
      }
      assurances={['Reports saved to your account', 'Pick up your roadmap where you stopped', 'Delete your data anytime']}
    >
      <h2>Welcome back</h2>
      <p className="sub">Sign in to see your reports and roadmap.</p>
      {signedOut && !error && <Banner kind="success">You've been signed out.</Banner>}
      {error && <Banner kind="error">{error}</Banner>}
      <form onSubmit={handleSubmit} noValidate>
        <div className={`field${errors.email ? ' invalid' : ''}`}>
          <label htmlFor="login-email">Email</label>
          <input type="email" id="login-email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <p className="err">{errors.email}</p>
        </div>
        <div className={`field${errors.password ? ' invalid' : ''}`}>
          <label htmlFor="login-pass">Password</label>
          <PasswordInput id="login-pass" autoComplete="current-password" placeholder="Your password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
          <p className="err">{errors.password}</p>
        </div>
        <div className="row-between">
          <span />
          <Link className="link" to="/forgot-password">Forgot password?</Link>
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" aria-hidden="true" />Signing in…</> : 'Sign in'}
        </button>
      </form>
      <p className="switch-line">Don't have an account? <Link className="link" to="/signup">Create one</Link></p>
    </AuthShell>
  );
};

export default Login;
