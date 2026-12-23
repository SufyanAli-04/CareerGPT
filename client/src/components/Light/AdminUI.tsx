import React, { useEffect, useRef } from 'react';
import '../../styles/admin.css';

/* ---------- icons ---------- */
const PATHS: Record<string, string> = {
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.3M21 20c0-2.6-1.6-4.5-4-5.2"/>',
  briefcase: '<rect x="3" y="7.5" width="18" height="12" rx="2"/><path d="M9 7.5V6a3 3 0 0 1 3-3v0a3 3 0 0 1 3 3v1.5M3 13h18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bell: '<path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  activity: '<path d="M3 12h4l2.5-6 4 12L16 12h5"/>',
  crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6L3 8Z"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5h18"/>',
  file: '<path d="M6 2.5h8L19 7.5v14H6z"/><path d="M14 2.5v5h5M9 13h6M9 17h6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  'user-plus': '<circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.3 2.7-5.5 6-5.5 1.5 0 2.9.5 3.9 1.3M18.5 15v6M15.5 18h6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.7C3.9 8.5 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.8 5.8l12.4 12.4"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  pencil: '<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4L16.5 4.5Z"/>',
  alert: '<path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 10v4.5M12 17.2v.1"/>',
};
export type AIconName = keyof typeof PATHS;

export const AIcon: React.FC<{ name: AIconName; size?: number }> = ({ name, size = 18 }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: PATHS[name] ?? '' }}
  />
);

/* ---------- small helpers ---------- */
export const initials = (name: string): string =>
  (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

export const timeAgo = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'Yesterday';
  if (d < 30) return `${d} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- pills ---------- */
type Tone = 'teal' | 'amber' | 'green' | 'red' | 'grey';
export const Pill: React.FC<{ tone: Tone; dot?: boolean; children: React.ReactNode }> = ({ tone, dot, children }) => (
  <span className={`adm-pill ${tone}`}>{dot && <span className="adm-pdot" />}{children}</span>
);

export const PlanPill: React.FC<{ plan: string }> = ({ plan }) => {
  const label = plan === 'premium' ? 'Premium' : plan === 'pro' ? 'Pro' : 'Free';
  return <Pill tone={plan === 'premium' ? 'amber' : plan === 'pro' ? 'teal' : 'grey'}>{label}</Pill>;
};

/* ---------- page head ---------- */
export const AdminHead: React.FC<{ title: string; text: string; children?: React.ReactNode }> = ({ title, text, children }) => (
  <div className="main-head">
    <div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
    <div className="adm-spacer" />
    {children}
  </div>
);

/* ---------- empty state ---------- */
export const EmptyState: React.FC<{ icon: AIconName; title: string; text: string; action?: React.ReactNode }> = ({ icon, title, text, action }) => (
  <div className="adm-empty">
    <div className="adm-eic"><AIcon name={icon} size={26} /></div>
    <h3>{title}</h3>
    <p>{text}</p>
    {action}
  </div>
);

/* ---------- pagination ---------- */
export const Pager: React.FC<{ page: number; pages: number; pageSize: number; total: number; noun: string; onPage: (p: number) => void }> = ({
  page, pages, pageSize, total, noun, onPage,
}) => {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const nums = Array.from({ length: pages }, (_, i) => i + 1);
  return (
    <div className="adm-pager">
      <span className="adm-page-info">Showing <b>{from}–{to}</b> of <b>{total}</b> {noun}</span>
      <span className="adm-spacer" />
      <span className="adm-page-info">Page <b>{page}</b> of <b>{pages}</b></span>
      <span className="adm-page-btns">
        <button type="button" disabled={page <= 1} aria-label="Previous page" onClick={() => onPage(page - 1)}>‹</button>
        {nums.map((n) => (
          <button type="button" key={n} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
        ))}
        <button type="button" disabled={page >= pages} aria-label="Next page" onClick={() => onPage(page + 1)}>›</button>
      </span>
    </div>
  );
};

/* ---------- table skeleton ---------- */
export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => (
      <div className="adm-skel-row" key={i}>
        <div className="skel adm-skel-av" />
        <div className="adm-skel-lines"><div className="skel" style={{ width: '38%', height: 14 }} /><div className="skel" style={{ width: '55%', height: 12, marginTop: 8 }} /></div>
        <div className="skel adm-skel-pill" />
      </div>
    ))}
  </div>
);

/* ---------- modal + confirm dialog ---------- */
interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  wide?: boolean;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, labelledBy, wide, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="adm-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`adm-modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>
  );
};

export const ModalHead: React.FC<{ id: string; title: string; text?: string; icon?: AIconName; danger?: boolean; onClose: () => void }> = ({
  id, title, text, icon, danger, onClose,
}) => (
  <div className="adm-modal-head">
    {icon && <div className={`adm-mic${danger ? ' red' : ''}`}><AIcon name={icon} size={22} /></div>}
    <div>
      <h3 id={id}>{title}</h3>
      {text && <p>{text}</p>}
    </div>
    <button type="button" className="adm-icon-btn adm-x" aria-label="Close dialog" onClick={onClose}><AIcon name="x" /></button>
  </div>
);

export interface ConfirmState {
  title: string;
  text: string;
  yes: string;
  icon: AIconName;
  danger?: boolean;
  onYes: () => Promise<void> | void;
}

export const ConfirmDialog: React.FC<{ state: ConfirmState | null; busy: boolean; onClose: () => void; onConfirm: () => void }> = ({ state, busy, onClose, onConfirm }) => (
  <Modal open={!!state} onClose={busy ? () => undefined : onClose} labelledBy="adm-confirm-title">
    {state && (
      <>
        <ModalHead id="adm-confirm-title" title={state.title} text={state.text} icon={state.icon} danger={state.danger} onClose={onClose} />
        <div className="adm-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy} autoFocus>Cancel</button>
          <button type="button" className={`btn${state.danger ? ' adm-danger' : ''}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : state.yes}
          </button>
        </div>
      </>
    )}
  </Modal>
);
