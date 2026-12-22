import React from 'react';
import { Link } from 'react-router-dom';
import { useLightPage } from '../../hooks/useLightPage';
import { AuthShell, SampleReport } from '../../components/Light';
import '../../styles/theme.css';

/**
 * There is no automated password-reset flow on the server yet, so this page
 * says so plainly instead of pretending to send an email.
 */
const ForgotPassword: React.FC = () => {
  useLightPage();
  return (
    <AuthShell
      heading="Locked out? Let's get you back in."
      lede="Your reports and roadmap are still saved to your account."
      report={<SampleReport title="Last resume score" role="Sample report · Frontend Developer" chipLabel="Next fixes" chips={['Add TypeScript', 'Add REST APIs', 'Impact bullets ✓']} />}
      assurances={['Reports saved to your account', 'Nothing is lost when you reset', 'Delete your data anytime']}
    >
      <h2>Reset your password</h2>
      <p className="sub">
        Automatic password reset isn't available yet. Send us the email you signed up with and we'll reset it for you by hand.
      </p>
      <Link className="btn btn-primary" to="/book-session" state={{ challenges: 'I need help resetting my password.' }}>
        Contact us to reset
      </Link>
      <p className="switch-line">Remembered it? <Link className="link" to="/login">Back to sign in</Link></p>
    </AuthShell>
  );
};

export default ForgotPassword;
