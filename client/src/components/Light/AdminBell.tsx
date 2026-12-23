import React, { useEffect, useRef, useState } from 'react';
import type { ActivityEvent } from '../../services/adminService';
import { AIcon, timeAgo, type AIconName } from './AdminUI';

const SEEN_KEY = 'careergpt_admin_notif_seen';
const CLEARED_KEY = 'careergpt_admin_notif_cleared';
const ICON: Record<string, AIconName> = { signup: 'user-plus', booking: 'calendar', upgrade: 'crown', resume: 'file', job: 'briefcase' };
// Only events that need the admin's attention become notifications.
const NOTIFY = new Set(['signup', 'booking', 'upgrade']);

const readTime = (key: string): number => Number(localStorage.getItem(key) || 0);

/** Bell in the admin dashboard header. Notifications are the latest signups, booking requests and plan changes. */
const AdminBell: React.FC<{ events: ActivityEvent[] }> = ({ events }) => {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => readTime(SEEN_KEY));
  const [cleared, setCleared] = useState(() => readTime(CLEARED_KEY));
  const ref = useRef<HTMLDivElement>(null);

  const items = events.filter((e) => NOTIFY.has(e.type) && +new Date(e.at) > cleared).slice(0, 6);
  const unread = items.filter((e) => +new Date(e.at) > seen).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Closing the list marks everything in it as read; the tint stays while it is open.
  const close = () => {
    setOpen(false);
    const now = Date.now();
    localStorage.setItem(SEEN_KEY, String(now));
    setSeen(now);
  };
  const clearAll = () => {
    const now = Date.now();
    localStorage.setItem(CLEARED_KEY, String(now));
    setCleared(now);
  };

  return (
    <div className="adm-bell" ref={ref}>
      <button type="button" className="adm-icon-btn" aria-label={`Notifications${unread ? `, ${unread} new` : ''}`} aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}>
        <AIcon name="bell" size={20} />
        {unread > 0 && <span className="adm-dot" />}
      </button>
      {open && (
        <div className="adm-dropdown" role="menu" aria-label="Notifications">
          {items.length === 0 ? (
            <>
              <div className="adm-dd-head"><b>Notifications</b></div>
              <div className="adm-dd-empty">
                <div className="adm-eic"><AIcon name="bell" size={24} /></div>
                <b>You are all caught up</b>
                <p>New signups, bookings, and plan changes will appear here.</p>
              </div>
            </>
          ) : (
            <>
              <div className="adm-dd-head"><b>Notifications</b><button type="button" onClick={clearAll}>Clear all</button></div>
              {items.map((n, i) => (
                <div key={`${n.at}-${i}`} className={`adm-notif${+new Date(n.at) > seen ? ' unread' : ''}`}>
                  <span className="adm-aic"><AIcon name={ICON[n.type] ?? 'bell'} size={16} /></span>
                  <div><p><b>{n.name}</b> {n.text}.</p><time>{timeAgo(n.at)}</time></div>
                  {+new Date(n.at) > seen && <span className="adm-unread-dot" aria-label="Unread" />}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminBell;
