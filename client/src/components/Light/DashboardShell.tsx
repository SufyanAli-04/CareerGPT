import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLightPage } from '../../hooks/useLightPage';
import SideNav from './SideNav';
import '../../styles/theme.css';

export const DashboardShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useLightPage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true, state: { signedOut: true } });
  };

  return (
    <div className="ct">
      <div className="dash-shell">
        <SideNav onLogout={() => setConfirm(true)} />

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

export default DashboardShell;
