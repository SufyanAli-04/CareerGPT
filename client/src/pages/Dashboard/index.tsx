import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { stripeService } from '../../services/stripeService';
import { successToast, errorToast } from '../../utils/toast';
import DashboardContent from './DashboardContent';
import DashboardShell from '../../components/Light/DashboardShell';

const Dashboard: React.FC = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isVerifying, setIsVerifying] = useState(false);
  const verifiedSessionsRef = React.useRef<string[]>([]);

  useEffect(() => {
    if (user?.userRole === 'Admin') {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    // Clear signup flag once they reach dashboard
    sessionStorage.removeItem('just_signed_up');
  }, []);

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    if (sessionId && !verifiedSessionsRef.current.includes(sessionId)) {
      // Mark as verification started to prevent duplicate runs
      verifiedSessionsRef.current.push(sessionId);

      const verifyStripePayment = async () => {
        setIsVerifying(true);
        try {
          const res = await stripeService.verifyCheckoutSession(sessionId);
          if (res.data && res.data.user) {
            updateUser(res.data.user);
            successToast(`Subscription plan activated successfully! 🎉`);
          } else {
            throw new Error('Verification failed');
          }
        } catch (err: any) {
          console.error(err);
          const errMsg = err?.response?.data?.message || err?.message || 'Verification error';
          errorToast(`Failed to verify payment session: ${errMsg}`);
        } finally {
          setIsVerifying(false);
          // Remove session_id from query params to avoid duplicate checks on page refresh
          searchParams.delete('session_id');
          setSearchParams(searchParams);
        }
      };

      verifyStripePayment();
    }
  }, [searchParams, setSearchParams, updateUser]);

  if (user?.userRole === 'Admin') {
    return (
      <div className="ct">
        <div className="verify">
          <div>
            <span className="spinner" aria-hidden="true" />
            <h3>Redirecting to the admin portal</h3>
            <p style={{ color: 'var(--muted)', margin: 0 }}>One moment…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell>
      {isVerifying && (
        <div className="verify">
          <div>
            <span className="spinner" aria-hidden="true" />
            <h3>Verifying your subscription</h3>
            <p style={{ color: 'var(--muted)', margin: 0 }}>Confirming your payment with Stripe…</p>
          </div>
        </div>
      )}
      <DashboardContent />
    </DashboardShell>
  );
};

export default Dashboard;
