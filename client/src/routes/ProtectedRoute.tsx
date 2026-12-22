import React, { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import PageLoader from '../components/Common/PageLoader';

const ProtectedRoute: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated, loading } = useAuth();

  // Remember whether this visit was ever signed in, so that signing out
  // (authenticated -> not authenticated) doesn't read as "you forgot to log in".
  const wasAuthenticated = useRef(false);
  if (isAuthenticated) wasAuthenticated.current = true;

  useEffect(() => {
    // Warn only when someone opens a protected page directly without a session
    if (!loading && !isAuthenticated && !wasAuthenticated.current) {
      toast.warning('Please login first ⚠️', { toastId: 'auth-required' });
    }
  }, [loading, isAuthenticated]);

  // While auth is hydrating, don't redirect. Show a loader instead of a blank page.
  // This prevents the flash where a token-holding user gets bounced to /login.
  if (loading) return <PageLoader />;

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={wasAuthenticated.current ? { signedOut: true } : { from: location }}
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
