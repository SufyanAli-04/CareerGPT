import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLightPage } from '../../hooks/useLightPage';
import { AuthShell, Banner, PasswordInput, SampleReport } from '../../components/Light';
import { authService } from '../../services/authService';
import '../../styles/theme.css';

const ResetPassword: React.FC = () => {
  useLightPage();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const busy = useRef(false);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (busy.current) return;
    setError('');
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    if (password !== confirm) { setError("The two passwords don't match."); return; }
    busy.current = true;
    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      setDone(true);
      window.setTimeout(() => navigate('/login', { replace: true }), 2500);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not reset your password right now. Try again in a moment.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthShell
      heading="Choose a new password."
      lede="Your reports and roadmap are still saved to your account."
      report={<SampleReport title="Last resume score" role="Sample report · Frontend Developer" chipLabel="Next fixes" chips={['Add TypeScript', 'Add REST APIs', 'Impact bullets ✓']} />}
      assurances={['Reports saved to your account', 'Nothing is lost when you reset', 'Delete your data anytime']}
    >
      <h2>Set a new password</h2>
      {!token && (
        <>
          <Banner kind="error">This reset link is missing its token. Open the link from your email again, or request a new one.</Banner>
          <Link className="btn btn-primary" to="/forgot-password">Request a new link</Link>
        </>
      )}
      {token && done && (
        <>
          <Banner kind="success">Your password has been updated. Taking you to sign in…</Banner>
          <Link className="btn btn-primary" to="/login">Sign in now</Link>
        </>
      )}
      {token && !done && (
        <>
          <p className="sub">Pick something at least 8 characters long. This link works once.</p>
          {error && <Banner kind="error">{error}</Banner>}
          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="rp-pass">New password</label>
              <PasswordInput id="rp-pass" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={setPassword} />
            </div>
            <div className="field">
              <label htmlFor="rp-confirm">Confirm new password</label>
              <PasswordInput id="rp-confirm" autoComplete="new-password" placeholder="Type it again" value={confirm} onChange={setConfirm} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" aria-hidden="true" />Saving…</> : 'Update password'}
            </button>
          </form>
          <p className="switch-line">Link expired? <Link className="link" to="/forgot-password">Request a new one</Link></p>
        </>
      )}
    </AuthShell>
  );
};

export default ResetPassword;
