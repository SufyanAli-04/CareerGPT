import React from 'react';
import { Link } from 'react-router-dom';
import { useLightPage } from '../../hooks/useLightPage';
import { useAuth } from '../../context/AuthContext';
import { Wordmark } from './index';
import '../../styles/theme.css';

export interface LegalSection { id: string; label: string }

const POLICIES = [
  { to: '/terms', label: 'Terms of Service' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/cookies', label: 'Cookie Policy' },
];

interface Props {
  eyebrow: string;
  title: string;
  intro: string;
  sections: LegalSection[];
  current: string;
  footerLabel: string;
  children: React.ReactNode;
}

const LegalLayout: React.FC<Props> = ({ eyebrow, title, intro, sections, current, footerLabel, children }) => {
  useLightPage();
  const { isAuthenticated } = useAuth();
  const next = POLICIES.find((p) => p.to !== current);
  return (
    <div className="ct">
      <header className="legal-head">
        <div className="legal-head-in">
          <Wordmark />
          <span style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <Link className="back" to="/">← Back to home</Link>
            {isAuthenticated
              ? <Link className="back" to="/dashboard" style={{ fontWeight: 700 }}>Dashboard</Link>
              : <Link className="back" to="/login" style={{ fontWeight: 700 }}>Sign in</Link>}
          </span>
        </div>
      </header>
      <main className="legal-main">
        <div className="legal-title">
          <span className="mono">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        <div className="legal-grid">
          <aside className="legal-side">
            <div className="legal-box">
              <h4>On this page</h4>
              <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}</nav>
            </div>
            <div className="legal-box">
              <h4>Other policies</h4>
              <nav>
                {POLICIES.map((p) => (
                  <Link key={p.to} to={p.to} className={p.to === current ? 'here' : ''}>{p.label}</Link>
                ))}
              </nav>
            </div>
          </aside>
          <article className="legal-doc">
            {children}
            <div className="legal-foot">
              <span>© 2026 {footerLabel}</span>
              {next && <Link className="link" to={next.to}>Read {next.label}</Link>}
            </div>
          </article>
        </div>
      </main>
    </div>
  );
};

export default LegalLayout;
