import { reportError } from '../../monitoring';
import React, { useEffect, useState } from 'react';
import '../../styles/inner.css';

/** True once `active` has stayed true for `ms` (used for the subtle "Still loading…" hint). */
export const useSlow = (active: boolean, ms = 6000): boolean => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) { setSlow(false); return; }
    const t = window.setTimeout(() => setSlow(true), ms);
    return () => window.clearTimeout(t);
  }, [active, ms]);
  return slow;
};

export const StillLoading: React.FC<{ active?: boolean }> = ({ active = true }) => {
  const slow = useSlow(active);
  if (!slow) return null;
  return <p className="still-loading" role="status">Still loading… the server may be waking up, this can take a few seconds.</p>;
};

type Variant = 'cards' | 'chat' | 'form' | 'list' | 'admin-dash';

/**
 * Skeleton for the content area only. The sidebar stays mounted, and the head and card sizes match
 * the real pages so nothing jumps when the content arrives.
 */
export const PageSkeleton: React.FC<{ variant?: Variant; head?: boolean }> = ({ variant = 'cards', head = true }) => (
  <div aria-busy="true" aria-label="Loading page">
    {head && (
      <div className="main-head">
        <div><div className="skel skel-title" /><div className="skel skel-sub" /></div>
      </div>
    )}
    {variant === 'chat' && (
      <div className="skel-chat">
        <div className="loading-card skel-chat-side"><div className="skel short" /><div className="skel" /><div className="skel mid" /><div className="skel" /></div>
        <div className="loading-card skel-chat-main"><div className="skel short" /><div className="skel" /><div className="skel mid" /></div>
      </div>
    )}
    {variant === 'form' && (
      <div className="skel-stack">
        <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel mid" /></div>
        <div className="skel-two">
          <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel" /><div className="skel mid" /></div>
          <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel" /><div className="skel mid" /></div>
        </div>
      </div>
    )}
    {variant === 'list' && (
      <div className="skel-stack">
        {[0, 1, 2, 3].map((i) => <div className="loading-card" key={i}><div className="skel short" /><div className="skel mid" /></div>)}
      </div>
    )}
    {variant === 'admin-dash' && (
      <>
        <div className="adm-stat-grid">
          {[0, 1, 2, 3].map((i) => (
            <div className="card adm-stat" key={i}>
              <div className="skel" style={{ height: 14, width: '55%' }} />
              <div className="skel" style={{ height: 34, width: '38%', margin: '14px 0 10px' }} />
              <div className="skel" style={{ height: 12, width: '80%' }} />
            </div>
          ))}
        </div>
        {[0, 1].map((r) => (
          <div className="adm-row wide-left" key={r}>
            <div className="card adm-panel"><div className="skel" style={{ height: 18, width: '32%' }} /><div className="skel" style={{ height: 170, marginTop: 20 }} /></div>
            <div className="card adm-panel"><div className="skel" style={{ height: 18, width: '40%' }} /><div className="skel" style={{ height: 170, marginTop: 20 }} /></div>
          </div>
        ))}
        <div className="adm-row thirds">
          {[0, 1, 2].map((i) => <div className="card adm-panel" key={i}><div className="skel" style={{ height: 18, width: '45%' }} /><div className="skel" style={{ height: 56, marginTop: 18 }} /></div>)}
        </div>
      </>
    )}
    {variant === 'cards' && (
      <div className="skel-stack">
        <div className="skel-two">
          <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel" /><div className="skel mid" /></div>
          <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel" /><div className="skel mid" /></div>
        </div>
        <div className="loading-card"><div className="skel short" /><div className="skel" /><div className="skel mid" /></div>
      </div>
    )}
    <StillLoading />
  </div>
);

/** Inline error with a Retry button, so a failed request never leaves a blank or half-rendered page. */
export const ErrorState: React.FC<{ title?: string; text?: string; onRetry?: () => void }> = ({
  title = "Couldn't load this page",
  text = 'Something went wrong while loading your data. Your account and saved work are fine.',
  onRetry,
}) => (
  <div className="card err-state" role="alert">
    <h3>{title}</h3>
    <p>{text}</p>
    <button className="btn" type="button" onClick={onRetry ?? (() => window.location.reload())}>Retry</button>
  </div>
);

/** Catches a crash while rendering one page so the rest of the shell (sidebar) keeps working. */
export class RouteErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error('Page crashed:', err); reportError(err); }
  render() {
    if (this.state.failed) {
      return <ErrorState title="This page hit a problem" text="It may be a temporary glitch loading the page. Retry, and if it keeps happening, go back to the dashboard." onRetry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
