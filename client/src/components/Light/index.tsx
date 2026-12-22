import React from 'react';
import { Link } from 'react-router-dom';

export const Wordmark: React.FC<{ to?: string }> = ({ to = '/' }) => (
  <Link to={to} className="wordmark" aria-label="CareerGPT home">
    <span className="mark">C</span>CareerGPT
  </Link>
);

const Tick = () => (
  <span className="tick">
    <svg viewBox="0 0 12 12" fill="none">
      <path d="M2 6.5 4.8 9 10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

export const Assurances: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="assure">
    {items.map((t) => (
      <li key={t}>
        <Tick />
        {t}
      </li>
    ))}
  </ul>
);

interface ReportProps {
  title: string;
  role: string;
  score?: number;
  bars?: { name: string; pct: number; amber?: boolean }[];
  chips?: string[];
  chipLabel?: string;
  flat?: boolean;
}

/** Sample report card — same numbers as the landing page hero. */
export const SampleReport: React.FC<ReportProps> = ({
  title,
  role,
  score = 82,
  bars = [
    { name: 'ATS match', pct: 78 },
    { name: 'Keywords', pct: 64, amber: true },
    { name: 'Impact bullets', pct: 88 },
  ],
  chips = ['TypeScript', 'REST APIs', 'CI/CD'],
  chipLabel = 'Missing keywords',
  flat,
}) => {
  const C = 201;
  return (
    <div
      className="report"
      aria-label="Sample resume report"
      style={flat ? { border: 0, boxShadow: 'none', padding: 0, maxWidth: 'none' } : undefined}
    >
      <div className="report-top">
        <div className="score-ring">
          <svg width="76" height="76" viewBox="0 0 76 76">
            <circle cx="38" cy="38" r="32" fill="none" stroke="#efe9dd" strokeWidth="7" />
            <circle
              cx="38" cy="38" r="32" fill="none" stroke="#0c6b5e" strokeWidth="7" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C - (C * score) / 100}
            />
          </svg>
          <div className="val"><b>{score}</b><span>/ 100</span></div>
        </div>
        <div>
          <h3>{title}</h3>
          <p className="role">{role}</p>
        </div>
      </div>
      <div className="bars">
        {bars.map((b) => (
          <div className="bar-row" key={b.name}>
            <span className="name">{b.name}</span>
            <div className="track"><div className={`fill${b.amber ? ' amber' : ''}`} style={{ width: `${b.pct}%` }} /></div>
            <span className="pct">{b.pct}%</span>
          </div>
        ))}
      </div>
      <div className="kw">
        <span className="mono">{chipLabel}</span>
        <div className="chips">
          {chips.map((c) => <span className="chip" key={c}>{c}</span>)}
        </div>
      </div>
    </div>
  );
};

export const Banner: React.FC<{ kind: 'error' | 'success'; children: React.ReactNode }> = ({ kind, children }) => (
  <div className={`banner ${kind} show`} role={kind === 'error' ? 'alert' : 'status'}>
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      {kind === 'error'
        ? <path d="M10 6v5M10 14.2v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        : <path d="m6.5 10.2 2.4 2.4 4.6-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
    <span>{children}</span>
  </div>
);

export const PasswordInput: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}> = ({ id, value, onChange, autoComplete, placeholder }) => {
  const [show, setShow] = React.useState(false);
  return (
    <div className="input-wrap">
      <input
        type={show ? 'text' : 'password'}
        id={id}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
};

/** Left (cream) + right (white) auth layout shared by login and register. */
export const AuthShell: React.FC<{
  heading: string;
  lede: string;
  report: React.ReactNode;
  assurances: string[];
  children: React.ReactNode;
}> = ({ heading, lede, report, assurances, children }) => (
  <div className="ct">
    <div className="auth-stage">
    <div className="auth">
      <div className="auth-left">
        <Wordmark />
        <div>
          <h2>{heading}</h2>
          <p className="lede" style={{ marginTop: 14 }}>{lede}</p>
        </div>
        {report}
        <Assurances items={assurances} />
      </div>
      <div className="auth-right">
        <Link className="back" to="/" aria-label="Back to home">← Back to home</Link>
        <div className="form-wrap">{children}</div>
      </div>
    </div>
    </div>
  </div>
);
