import React, { useEffect, useState } from 'react';

/** Score ring from the design (104px by default). */
export const Ring: React.FC<{ score: number; size?: number }> = ({ score, size = 104 }) => {
  const r = 45;
  const C = 2 * Math.PI * r;
  const [offset, setOffset] = useState(C);
  useEffect(() => {
    const t = setTimeout(() => setOffset(C - (C * Math.max(0, Math.min(100, score))) / 100), 120);
    return () => clearTimeout(t);
  }, [score, C]);
  return (
    <div className="ip-ring" style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100`}>
      <svg width={size} height={size} viewBox="0 0 104 104">
        <circle cx="52" cy="52" r={r} fill="none" stroke="#efe9dd" strokeWidth="9" />
        <circle cx="52" cy="52" r={r} fill="none" stroke="#0c6b5e" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={offset} style={{ transition: 'stroke-dashoffset 1s ease' }} />
      </svg>
      <div className="val"><b>{score}</b><span>/ 100</span></div>
    </div>
  );
};

export const BarRow: React.FC<{ name: string; value: number; amberBelow?: number; suffix?: string }> = ({ name, value, amberBelow = 70, suffix = '' }) => {
  const [w, setW] = useState(0);
  useEffect(() => { const t = setTimeout(() => setW(value), 120); return () => clearTimeout(t); }, [value]);
  return (
    <div className="bar-row">
      <span className="name">{name}</span>
      <div className="track"><div className={`fill${value < amberBelow ? ' amber' : ''}`} style={{ width: `${w}%` }} /></div>
      <span className="pct">{value}{suffix}</span>
    </div>
  );
};

/** Light confirm dialog (replaces the dark purple ConfirmModal on inner pages). */
export const Confirm: React.FC<{
  open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean;
  onConfirm: () => void; onClose: () => void;
}> = ({ open, title, text, confirmLabel = 'Confirm', danger, onConfirm, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back show" role="dialog" aria-modal="true" aria-labelledby="cf-title" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3 id="cf-title">{title}</h3>
        <p>{text}</p>
        <div className="actions">
          <button className="btn ghost" onClick={onClose} autoFocus>Cancel</button>
          <button className={`btn${danger ? ' danger' : ''}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
};

export const Spinner: React.FC = () => <span className="spinner on" aria-hidden="true" />;

export const Empty: React.FC<{ icon?: React.ReactNode; title: string; text: string; children?: React.ReactNode }> = ({ icon, title, text, children }) => (
  <div className="empty">
    {icon && <div className="glyph">{icon}</div>}
    <h3>{title}</h3>
    <p>{text}</p>
    {children}
  </div>
);

export const SkeletonCards: React.FC<{ n?: number }> = ({ n = 3 }) => (
  <div className="skeleton-grid" aria-busy="true" aria-label="Loading">
    {Array.from({ length: n }).map((_, i) => (
      <div className="loading-card" key={i}><div className="skel short" /><div className="skel" /><div className="skel mid" /></div>
    ))}
  </div>
);
