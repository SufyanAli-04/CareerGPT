import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';

interface Item { id: string; message: string; type: string; timestamp: string; seen?: boolean }

/** Notification history built from the app's toasts, stored per user in localStorage. */
const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const key = user ? `careergpt_notifications_${user._id}` : '';

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    if (!user) { setItems([]); return; }
    try { const s = localStorage.getItem(key); if (s) setItems(JSON.parse(s)); } catch { /* ignore corrupt data */ }

    return toast.onChange((p) => {
      if (p.status !== 'added' || !p.content) return;
      const message = typeof p.content === 'string' ? p.content : (p.content as any).props?.children || String(p.content);
      if (typeof message !== 'string' || !message.trim()) return;
      setItems((prev) => {
        if (prev[0]?.message === message) return prev;
        const next = [{ id: `${p.id}_${Date.now()}`, message, type: p.type || 'info', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), seen: false }, ...prev].slice(0, 50);
        localStorage.setItem(key, JSON.stringify(next));
        return next;
      });
    });
  }, [user, key]);

  const save = (next: Item[]) => { setItems(next); if (key) localStorage.setItem(key, JSON.stringify(next)); };
  const unseen = items.filter((n) => !n.seen).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && unseen) save(items.map((n) => ({ ...n, seen: true })));
  };

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications${unseen ? `, ${unseen} new` : ''}`} aria-expanded={open}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6ZM10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {unseen > 0 && <span className="dot">{unseen}</span>}
      </button>
      {open && (
        <div className="notif">
          <div className="notif-head">
            Notifications
            {items.length > 0 && <button onClick={() => save([])}>Clear all</button>}
          </div>
          <div className="notif-list">
            {items.length ? items.map((n) => (
              <div className="notif-item" key={n.id}>
                <i className={n.type} />
                <div>{n.message}<small>{n.timestamp}</small></div>
              </div>
            )) : <div className="notif-empty">No notifications yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
