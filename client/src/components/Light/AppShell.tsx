import React, { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLightPage } from '../../hooks/useLightPage';
import SideNav from './SideNav';
import { InsideShell } from './InsideShell';
import '../../styles/inner.css';

const GUEST_BLOCKED = ['/chatbot', '/interview', '/roadmap', '/notes', '/how-it-works'];
const ADMIN_ALLOWED = ['/how-it-works'];
// Admins have one Account page instead of the job-seeker Profile and Settings.
const ADMIN_ACCOUNT_REDIRECT = ['/profile', '/settings'];


/** The ONE layout every logged-in (non-admin) route renders inside. */
export const Shell: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => {
  useLightPage();
  useEffect(() => {
    document.documentElement.classList.add('ip-active');
    return () => document.documentElement.classList.remove('ip-active');
  }, []);

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [guestModal, setGuestModal] = useState(false);
  const isAdmin = user?.userRole === 'Admin';

  // Same access rules the old layout enforced.
  useEffect(() => {
    if (user?.userRole === 'Guest' && GUEST_BLOCKED.includes(pathname)) {
      setGuestModal(true);
      navigate('/resume', { replace: true });
    }
  }, [user, pathname, navigate]);
  useEffect(() => {
    if (!isAdmin) return;
    if (ADMIN_ACCOUNT_REDIRECT.includes(pathname)) navigate('/admin/account', { replace: true });
    else if (!pathname.startsWith('/admin') && !ADMIN_ALLOWED.includes(pathname)) navigate('/admin/dashboard', { replace: true });
  }, [isAdmin, pathname, navigate]);
  useEffect(() => setOpen(false), [pathname]);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true, state: { signedOut: true } });
  };
  const close = () => setOpen(false);

  const logo = (
    <Link to={isAdmin ? '/admin/dashboard' : '/dashboard'} className="wordmark" aria-label="CareerGPT home">
      <span className="mark">C</span>CareerGPT
    </Link>
  );

  return (
    <div className="ip">
      <div className="mobile-bar">
        {logo}
        <button type="button" className="menu-btn" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="app">
        <SideNav drawer open={open} onNavigate={close} onLogout={() => setConfirmLogout(true)} />
        <main className="main">
          <div className={wide ? undefined : 'page-in'}>{children}</div>
        </main>
      </div>

      {confirmLogout && (
        <div className="modal-back show" role="dialog" aria-modal="true" aria-labelledby="lo-title" onClick={() => setConfirmLogout(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 id="lo-title">Log out?</h3>
            <p>You'll be signed out on this device. Your resumes, reports, and notes stay saved in your account.</p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setConfirmLogout(false)} autoFocus>Cancel</button>
              <button className="btn" onClick={doLogout}>Log out</button>
            </div>
          </div>
        </div>
      )}
      {guestModal && (
        <div className="modal-back show" role="dialog" aria-modal="true" aria-labelledby="gm-title" onClick={() => setGuestModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 id="gm-title">Create an account to use this tool</h3>
            <p>Guest mode covers the resume analyzer. The chatbot, interview prep, roadmap and Learning Hub need a free account.</p>
            <div className="actions">
              <button className="btn ghost" onClick={() => setGuestModal(false)}>Not now</button>
              <button className="btn" onClick={() => { logout(); navigate('/signup'); }}>Sign up free</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Pages keep writing <AppShell>...</AppShell>. Inside the persistent AppLayout that renders just the page content,
 * so the sidebar is mounted once and never remounts or flickers when you switch pages.
 */
export const AppShell: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => {
  const inside = useContext(InsideShell);
  return inside ? <>{children}</> : <Shell wide={wide}>{children}</Shell>;
};

export default AppShell;
