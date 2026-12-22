import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLightPage } from '../../hooks/useLightPage';
import { AuthShell, Banner, SampleReport } from '../../components/Light';
import { authService } from '../../services/authService';
import '../../styles/theme.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RESET_PREFILL = 'Password reset request for my account email: ';

/**
 * Real reset flow when the server can send email (Resend configured).
 * Otherwise we say so plainly and send people to the contact form, instead of pretending to email them.
 */
const ForgotPassword: React.FC = () => {
  useLightPage();
  const [mode, setMode] = useState<'checking' | 'email' | 'contact'>('checking');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    authService.resetStatus()
      .then((r) => { if (alive) setMode(r.data.emailEnabled ? 'email' : 'contact'); })
      .catch(() => { if (alive) setMode('contact'); });
    return () => { alive = false; };
  }, []);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy.current) return;
    setError('');
    if (!EMAIL_RE.test(email.trim())) { setError('Enter a valid email address.'); return; }
    busy.current = true;
    setLoading(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
    } catch (err: any) {
      if (err?.response?.data?.code === 'EMAIL_NOT_CONFIGURED') setMode('contact');
      else setError(err?.response?.data?.message || 'Could not send the reset link right now. Try again in a moment.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthShell
      heading="Locked out? Let's get you back in."
      lede="Your reports and roadmap are still saved to your account."
      report={<SampleReport title="Last resume score" role="Sample report · Frontend Developer" chipLabel="Next fixes" chips={['Add TypeScript', 'Add REST APIs', 'Impact bullets ✓']} />}
      assurances={['Reports saved to your account', 'Nothing is lost when you reset', 'Delete your data anytime']}
    >
      <h2>Reset your password</h2>

      {mode === 'checking' && <p className="sub" aria-busy="true">One moment…</p>}

      {mode === 'email' && !sent && (
        <>
          <p className="sub">Enter the email you signed up with and we'll send you a link to choose a new password.</p>
          {error && <Banner kind="error">{error}</Banner>}
          <form onSubmit={submit} noValidate>
            <div className={`field${error && !loading ? ' invalid' : ''}`}>
              <label htmlFor="fp-email">Email</label>
              <input type="email" id="fp-email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" aria-hidden="true" />Sending…</> : 'Send reset link'}
            </button>
          </form>
        </>
      )}

      {mode === 'email' && sent && (
        <>
          <Banner kind="success">If an account exists for that email, a reset link is on its way.</Banner>
          <p className="sub">The link works once and expires in 30 minutes. Check your spam folder if it doesn't show up.</p>
        </>
      )}

      {mode === 'contact' && (
        <>
          <p className="sub">
            Automatic password reset by email isn't switched on yet. Send us the email you signed up with and we'll reset it for you by hand.
          </p>
          <Link className="btn btn-primary" to="/#contact" state={{ prefillMessage: RESET_PREFILL }}>
            Contact us to reset
          </Link>
        </>
      )}

      <p className="switch-line">Remembered it? <Link className="link" to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
};

export default ForgotPassword;
