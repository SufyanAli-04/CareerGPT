import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLightPage } from '../../hooks/useLightPage';
import { extractInitials } from '../../utils/helpers';
import { Wordmark } from './index';
import '../../styles/theme.css';

const S = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none' } as const;
const stroke = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const ICONS = {
  dashboard: <svg {...S}><rect x="3" y="3" width="8" height="8" rx="2" {...stroke} /><rect x="13" y="3" width="8" height="8" rx="2" {...stroke} /><rect x="3" y="13" width="8" height="8" rx="2" {...stroke} /><rect x="13" y="13" width="8" height="8" rx="2" {...stroke} /></svg>,
  chat: <svg {...S}><path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V5Z" {...stroke} /></svg>,
  resume: <svg {...S}><path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" {...stroke} /><path d="M14 3v5h5M9.5 13h5M9.5 17h5" {...stroke} /></svg>,
  jobs: <svg {...S}><circle cx="11" cy="11" r="7" {...stroke} /><path d="m20 20-3.8-3.8" {...stroke} /></svg>,
  roadmap: <svg {...S}><path d="M5 20V9a3 3 0 0 1 3-3h8M19 4v11a3 3 0 0 1-3 3H8" {...stroke} /><circle cx="5" cy="20" r="1.6" fill="currentColor" /><circle cx="19" cy="4" r="1.6" fill="currentColor" /></svg>,
  interview: <svg {...S}><rect x="9" y="3" width="6" height="11" rx="3" {...stroke} /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" {...stroke} /></svg>,
  notes: <svg {...S}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z" {...stroke} /></svg>,
  profile: <svg {...S}><circle cx="12" cy="8" r="4" {...stroke} /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" {...stroke} /></svg>,
  settings: <svg {...S}><circle cx="12" cy="12" r="3.2" {...stroke} /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" {...stroke} /></svg>,
  users: <svg {...S}><circle cx="9" cy="8" r="3.5" {...stroke} /><path d="M2.5 20c.8-3.3 3.3-5 6.5-5s5.7 1.7 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 15.2c1.8.7 3 2.3 3.5 4.8" {...stroke} /></svg>,
  calendar: <svg {...S}><rect x="3.5" y="5" width="17" height="15" rx="2" {...stroke} /><path d="M3.5 10h17M8 3v4M16 3v4" {...stroke} /></svg>,
  logout: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" {...stroke} /></svg>,
};

type Item = { label: string; to: string; icon: React.ReactNode };

const TOOLS: Item[] = [
  { label: 'Career Chatbot', to: '/chatbot', icon: ICONS.chat },
  { label: 'Resume Analyzer', to: '/resume', icon: ICONS.resume },
  { label: 'Job Matcher', to: '/jobs', icon: ICONS.jobs },
  { label: 'Career Roadmap', to: '/roadmap', icon: ICONS.roadmap },
  { label: 'Interview Prep', to: '/interview', icon: ICONS.interview },
  { label: 'Learning Hub', to: '/notes', icon: ICONS.notes },
];
const ACCOUNT: Item[] = [
  { label: 'My Profile', to: '/profile', icon: ICONS.profile },
  { label: 'Settings', to: '/settings', icon: ICONS.settings },
];
const ADMIN: Item[] = [
  { label: 'Users', to: '/admin/users', icon: ICONS.users },
  { label: 'Jobs Database', to: '/admin/jobs', icon: ICONS.jobs },
  { label: 'Session Bookings', to: '/admin/bookings', icon: ICONS.calendar },
];

const NavItem: React.FC<Item> = ({ label, to, icon }) => (
  <NavLink to={to} end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
    {icon}<span>{label}</span>
  </NavLink>
);

export const DashboardShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useLightPage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const isAdmin = user?.userRole === 'Admin';

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true, state: { signedOut: true } });
  };

  return (
    <div className="ct">
      <div className="dash-shell">
        <aside className="sidebar" aria-label="Main navigation">
          <Wordmark to="/dashboard" />
          <NavItem label="Dashboard" to={isAdmin ? '/admin/dashboard' : '/dashboard'} icon={ICONS.dashboard} />
          {isAdmin ? (
            <>
              <div className="nav-label mono">Admin</div>
              {ADMIN.map((i) => <NavItem key={i.to} {...i} />)}
            </>
          ) : (
            <>
              <div className="nav-label mono">AI Tools</div>
              {TOOLS.map((i) => <NavItem key={i.to} {...i} />)}
            </>
          )}
          <div className="nav-label mono">Account</div>
          {ACCOUNT.map((i) => <NavItem key={i.to} {...i} />)}
          <div className="side-spacer" />
          <div className="user-card">
            <div className="user-row">
              <span className="avatar">
                {user?.avatar ? <img src={user.avatar} alt="" style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }} /> : user ? extractInitials(user.name) : '?'}
              </span>
              <span className="who"><b>{user?.name || 'Account'}</b><span>{user?.email}</span></span>
            </div>
            <button className="logout" onClick={() => setConfirm(true)}>{ICONS.logout}Log out</button>
          </div>
        </aside>

        <div className="dash-main">{children}</div>
      </div>

      {confirm && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="logout-title" onClick={() => setConfirm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 id="logout-title">Log out of CareerGPT?</h3>
            <p>Your reports and roadmap stay saved to your account. You can sign back in anytime.</p>
            <div className="modal-actions">
              <button className="btn btn-ghost btn-cancel" onClick={() => setConfirm(false)} autoFocus>Cancel</button>
              <button className="btn btn-danger" onClick={doLogout}>Log out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { TOOLS };
export default DashboardShell;
