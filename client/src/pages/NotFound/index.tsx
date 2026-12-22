import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/inner.css';

const NotFound: React.FC = () => {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('lp-active', 'ip-active');
    return () => root.classList.remove('lp-active', 'ip-active');
  }, []);
  return (
    <div className="ip" style={{ minHeight: '100vh', background: 'var(--cream)', display: 'grid', gridTemplateRows: 'auto 1fr', placeItems: 'center' }}>
      <div className="pub-nav" style={{ width: '100%', alignSelf: 'start' }}>
        <Link className="wordmark" to="/"><span className="mark">C</span>CareerGPT</Link>
        <div className="spacer" />
        {isAuthenticated ? (
          <Link className="btn small" to="/dashboard">Dashboard</Link>
        ) : (
          <>
            <Link className="btn ghost small" to="/login">Sign in</Link>
            <Link className="btn small" to="/signup">Get started</Link>
          </>
        )}
      </div>
      <div className="notfound">
        
        <div className="code">404</div>
        <h2>This page doesn't exist</h2>
        <p>The link may be old, or the address has a typo. Your account and everything in it are fine.</p>
        <div className="actions">
          <Link className="btn" to="/">Back to home</Link>
          <Link className="btn ghost" to={isAuthenticated ? '/dashboard' : '/login'}>{isAuthenticated ? 'Go to dashboard' : 'Sign in'}</Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
