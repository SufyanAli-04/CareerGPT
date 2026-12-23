import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { extractInitials } from '../../utils/helpers';
import { planLabel } from '../../config/plans';
import { ICONS } from './icons';
import { Link } from 'react-router-dom';
import '../../styles/sidenav.css';

type Item = { label: string; to: string; icon: React.ReactNode };

export const TOOLS: Item[] = [
  { label: 'Resume Analyzer', to: '/resume', icon: ICONS.resume },
  { label: 'Job Matcher', to: '/jobs', icon: ICONS.jobs },
  { label: 'Career Chatbot', to: '/chatbot', icon: ICONS.chat },
  { label: 'Interview Prep', to: '/interview', icon: ICONS.interview },
  { label: 'Career Roadmap', to: '/roadmap', icon: ICONS.roadmap },
  { label: 'Learning Hub', to: '/notes', icon: ICONS.notes },
];
const ACCOUNT: Item[] = [
  { label: 'My Profile', to: '/profile', icon: ICONS.profile },
  { label: 'Settings', to: '/settings', icon: ICONS.settings },
];
const ADMIN_ACCOUNT: Item[] = [{ label: 'Account', to: '/admin/account', icon: ICONS.profile }];
const ADMIN: Item[] = [
  { label: 'Admin Dashboard', to: '/admin/dashboard', icon: ICONS.dashboard },
  { label: 'Users', to: '/admin/users', icon: ICONS.users },
  { label: 'Jobs', to: '/admin/jobs', icon: ICONS.jobs },
  { label: 'Session Bookings', to: '/admin/bookings', icon: ICONS.calendar },
];


const NavItem: React.FC<Item & { onNavigate?: () => void }> = ({ label, to, icon, onNavigate }) => (
  <NavLink to={to} end onClick={onNavigate} className={({ isActive }) => `sn-item${isActive ? ' active' : ''}`}>
    {icon}<span>{label}</span>
  </NavLink>
);

/**
 * The single sidebar used by every logged-in page (dashboard and all tool pages).
 * Both page shells render this, so the logo, spacing, items and user card cannot drift apart.
 */
const SideNav: React.FC<{ onLogout: () => void; onNavigate?: () => void; open?: boolean; drawer?: boolean }> = ({ onLogout, onNavigate, open, drawer }) => {
  const { user } = useAuth();
  const isAdmin = user?.userRole === 'Admin';
  const home = isAdmin ? '/admin/dashboard' : '/dashboard';
  return (
    <aside className={`side-nav${drawer ? ' sn-drawer' : ''}${open ? ' open' : ''}`} aria-label="Main navigation">
      <Link to={home} className="sn-brand" aria-label="CareerGPT home"><span className="sn-mark">C</span>CareerGPT</Link>
      {!isAdmin && <NavItem label="Dashboard" to={home} icon={ICONS.dashboard} onNavigate={onNavigate} />}
      {isAdmin ? (
        <>
          <div className="sn-label">Admin</div>
          {ADMIN.map((i) => <NavItem key={i.to} {...i} onNavigate={onNavigate} />)}
        </>
      ) : (
        <>
          <div className="sn-label">AI Tools</div>
          {TOOLS.map((i) => <NavItem key={i.to} {...i} onNavigate={onNavigate} />)}
        </>
      )}
      <div className="sn-label">Account</div>
      {(isAdmin ? ADMIN_ACCOUNT : ACCOUNT).map((i) => <NavItem key={i.to} {...i} onNavigate={onNavigate} />)}
      <div className="sn-spacer" />
      <div className="sn-user">
        <span className="sn-avatar">
          {user?.avatar ? <img src={user.avatar} alt="" /> : user ? extractInitials(user.name) : '?'}
        </span>
        <span className="sn-who" title={user?.email}><b>{user?.name || 'Account'}</b><span>{isAdmin ? 'Admin account' : user?.plan ? planLabel(user.plan) : user?.email}</span></span>
      </div>
      <button type="button" className="sn-logout" onClick={onLogout}>{ICONS.logout}<span>Log out</span></button>
    </aside>
  );
};

export default SideNav;
