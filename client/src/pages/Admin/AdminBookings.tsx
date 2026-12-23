import React, { useCallback, useEffect, useState } from 'react';
import adminService, { type AdminBooking } from '../../services/adminService';
import { AdminHead, AIcon, ConfirmDialog, type ConfirmState, EmptyState, initials, Pill, TableSkeleton } from '../../components/Light/AdminUI';
import { StillLoading } from '../../components/Light/PageState';
import { errorToast, successToast } from '../../utils/toast';

type Shown = 'Pending' | 'Upcoming' | 'Ongoing' | 'Completed' | 'Cancelled';
const FILTERS: Array<'All' | Shown> = ['All', 'Pending', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'];
const TONE: Record<Shown, 'amber' | 'teal' | 'green' | 'red'> = { Pending: 'amber', Upcoming: 'teal', Ongoing: 'teal', Completed: 'green', Cancelled: 'red' };

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** What the admin sees. Approved sessions are Upcoming, become Ongoing on the day, and count as Completed once the day has passed. */
const shownStatus = (b: AdminBooking): Shown => {
  if (b.status === 'cancelled') return 'Cancelled';
  if (b.status === 'completed') return 'Completed';
  if (b.status === 'pending') return 'Pending';
  const t = todayStr();
  if (b.date < t) return 'Completed';
  return b.date === t ? 'Ongoing' : 'Upcoming';
};

const dayLabel = (b: AdminBooking) => {
  const [y, m, d] = b.date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
const whenLabel = (b: AdminBooking) => `${dayLabel(b)}, ${b.timeSlot} PKT`;

const ORDER: Record<Shown, number> = { Pending: 0, Ongoing: 1, Upcoming: 2, Completed: 3, Cancelled: 4 };

const AdminBookings: React.FC = () => {
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  const [filter, setFilter] = useState<'All' | Shown>('All');
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    adminService
      .getAdminBookings()
      .then((res) => { if (alive) setBookings(res.data.bookings ?? []); })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const act = async (b: AdminBooking, fn: () => Promise<unknown>, ok: string) => {
    setWorking(b._id);
    try {
      await fn();
      successToast(ok);
      reload();
    } catch (err: any) {
      errorToast(err?.response?.data?.message || 'That did not work. Please try again.');
    } finally {
      setWorking(null);
    }
  };

  const cancel = (b: AdminBooking) => setConfirm({
    title: 'Cancel this session?',
    text: `The ${b.sessionType || 'Career Guidance'} session with ${b.name} (${whenLabel(b)}) will be cancelled and the time slot becomes free again.`,
    yes: 'Cancel session', danger: true, icon: 'calendar',
    onYes: async () => {
      setBusy(true);
      try {
        await adminService.cancelBooking(b._id);
        successToast(`Session with ${b.name} cancelled.`);
        setConfirm(null);
        reload();
      } catch (err: any) {
        errorToast(err?.response?.data?.message || 'Could not cancel the session.');
      } finally {
        setBusy(false);
      }
    },
  });

  const counts: Record<string, number> = { All: bookings.length };
  FILTERS.slice(1).forEach((f) => { counts[f] = bookings.filter((b) => shownStatus(b) === f).length; });
  const list = bookings
    .filter((b) => filter === 'All' || shownStatus(b) === filter)
    .sort((a, b) => ORDER[shownStatus(a)] - ORDER[shownStatus(b)] || (a.date + a.timeSlot).localeCompare(b.date + b.timeSlot));

  return (
    <div>
      <AdminHead title="Session Bookings" text="Career sessions users have requested. Approve pending requests, then mark sessions complete once they happen." />

      {loading && bookings.length === 0 && !error && (
        <div className="card adm-table-card"><TableSkeleton /><div style={{ padding: '0 16px 14px' }}><StillLoading /></div></div>
      )}
      {error && bookings.length === 0 && (
        <div className="card adm-table-card"><EmptyState icon="alert" title="Couldn't load bookings" text="The server didn't answer. Nothing was changed, so try again." action={<button type="button" className="btn" onClick={reload}>Retry</button>} /></div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div className="card">
          <EmptyState icon="calendar" title="No session bookings yet"
            text="When a user requests a career session from the site, it will appear here for you to approve. Nothing needs your attention right now." />
        </div>
      )}

      {bookings.length > 0 && (
        <>
          <div className="adm-pill-row" role="group" aria-label="Filter bookings by status">
            {FILTERS.map((f) => (
              <button key={f} type="button" className="adm-fpill" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f}<span className="cnt">{counts[f]}</span>
              </button>
            ))}
          </div>
          <div className="card adm-table-card" aria-busy={loading}>
            {list.length === 0 ? (
              <EmptyState icon="calendar" title="No bookings with this status" text="Nothing here right now. Switch to another filter to see the rest of your bookings."
                action={<button type="button" className="btn ghost" onClick={() => setFilter('All')}>Show all bookings</button>} />
            ) : (
              <table className="adm-tbl" aria-label="Session bookings">
                <thead><tr><th>User</th><th>Session type</th><th>Date and time</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
                <tbody>
                  {list.map((b) => {
                    const st = shownStatus(b);
                    const isBusy = working === b._id;
                    return (
                      <tr key={b._id}>
                        <td className="cell-main">
                          <div className="adm-cell-user">
                            <span className="adm-avatar">{initials(b.name)}</span>
                            <span><b>{b.name}</b><small>{b.email}</small></span>
                          </div>
                        </td>
                        <td data-label="Session type">
                          <span>{b.sessionType || 'Career Guidance'}</span>
                          {(b.businessSize || b.challenges) && (
                            <div className="adm-note" title={b.challenges || ''}>{[b.businessSize, b.challenges?.split('\n')[0]].filter(Boolean).join(' · ').slice(0, 80)}</div>
                          )}
                        </td>
                        <td data-label="Date and time" className="adm-muted"><span className="adm-nowrap">{dayLabel(b)}</span><span className="adm-when-time">{b.timeSlot} PKT</span></td>
                        <td data-label="Status"><Pill tone={TONE[st]} dot>{st}</Pill></td>
                        <td data-label="Actions">
                          <div className="adm-row-actions">
                            {b.status === 'pending' && (
                              <>
                                <button type="button" className="adm-act teal" disabled={isBusy} onClick={() => act(b, () => adminService.approveBooking(b._id), `Session with ${b.name} approved.`)} title="Approve this session request"><AIcon name="check" size={15} />Approve</button>
                                <button type="button" className="adm-act danger" disabled={isBusy} onClick={() => cancel(b)} title="Cancel this session"><AIcon name="x" size={15} />Cancel</button>
                              </>
                            )}
                            {(b.status === 'upcoming' || b.status === 'ongoing') && st !== 'Completed' && (
                              <>
                                <button type="button" className="adm-act teal" disabled={isBusy} onClick={() => act(b, () => adminService.completeBooking(b._id), `Session with ${b.name} marked complete.`)} title="Mark this session as completed"><AIcon name="check" size={15} />Complete</button>
                                <button type="button" className="adm-act danger" disabled={isBusy} onClick={() => cancel(b)} title="Cancel this session"><AIcon name="x" size={15} />Cancel</button>
                              </>
                            )}
                            {(b.status === 'completed' || b.status === 'cancelled' || st === 'Completed') && <span className="adm-protected">No actions</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      <ConfirmDialog state={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => confirm && confirm.onYes()} />
    </div>
  );
};

export default AdminBookings;
