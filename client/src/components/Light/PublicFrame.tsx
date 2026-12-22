import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/inner.css';

/** Cream page chrome (nav + footer) for public pages such as /pricing. */
const PublicFrame: React.FC<{ children: React.ReactNode; current?: 'pricing' | 'none' }> = ({ children, current = 'pricing' }) => {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('lp-active', 'ip-active');
    return () => root.classList.remove('lp-active', 'ip-active');
  }, []);

  return (
    <div className="ip" style={{ minHeight: '100vh', background: 'var(--paper)' }}>
      <div className="pub-nav">
        <Link className="wordmark" to="/"><span className="mark">C</span>CareerGPT</Link>
        <nav aria-label="Site">
          <Link to="/#features">Features</Link>
          <Link to="/#how">How it works</Link>
          <Link to="/pricing" aria-current={current === 'pricing' ? 'page' : undefined} style={current === 'pricing' ? { color: 'var(--ink)', fontWeight: 700 } : undefined}>Pricing</Link>
          <Link to="/#faq">FAQ</Link>
        </nav>
        <div className="spacer" />
        {isAuthenticated ? (
          <Link className="btn small" to="/dashboard">Dashboard</Link>
        ) : (
          <>
            <Link className="btn ghost small" to="/login">Sign in</Link>
            <Link className="btn small" to="/signup">Start free</Link>
          </>
        )}
      </div>
      {children}
      <div className="pub-foot">
        <Link className="wordmark" to="/" style={{ fontSize: 15 }}><span className="mark" style={{ width: 24, height: 24, fontSize: 12 }}>C</span>CareerGPT</Link>
        <span>Honest tools for job seekers.</span>
        <nav aria-label="Footer">
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/book-session">Contact</Link>
        </nav>
      </div>
    </div>
  );
};

export default PublicFrame;
