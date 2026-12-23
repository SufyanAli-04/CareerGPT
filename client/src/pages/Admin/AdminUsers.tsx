import React, { useCallback, useEffect, useRef, useState } from 'react';
import adminService, { type AdminUser } from '../../services/adminService';
import {
  AdminHead, AIcon, ConfirmDialog, type ConfirmState, EmptyState, formatDay, initials, Pager, PlanPill, Pill, TableSkeleton,
} from '../../components/Light/AdminUI';
import { StillLoading } from '../../components/Light/PageState';
import { errorToast, successToast } from '../../utils/toast';

const PAGE_SIZE = 8;

const AdminUsers: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [overall, setOverall] = useState<number | null>(null); // kept between loads so the count never flickers
  const [admins, setAdmins] = useState(0);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [sort, setSort] = useState('newest');
  const [tick, setTick] = useState(0);

  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [busy, setBusy] = useState(false);
  const firstLoad = useRef(true);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    adminService
      .getUsers({ search: debounced, role, status, plan, sort, page, limit: PAGE_SIZE })
      .then((res) => {
        if (!alive) return;
        setUsers(res.data.users);
        setOverall(res.data.overall);
        setAdmins(res.data.admins ?? 0);
        setTotal(res.data.pagination.total);
        setPages(res.data.pagination.pages);
        if (page > res.data.pagination.pages) setPage(res.data.pagination.pages);
      })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) { setLoading(false); firstLoad.current = false; } });
    return () => { alive = false; };
  }, [debounced, role, status, plan, sort, page, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const filtersOn = !!(debounced || role || status || plan);
  const resetFilters = () => { setSearch(''); setDebounced(''); setRole(''); setStatus(''); setPlan(''); setPage(1); };
  const onFilter = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setPage(1); };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      successToast(ok);
      setConfirm(null);
      reload();
    } catch (err: any) {
      errorToast(err?.response?.data?.message || 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const suspend = (u: AdminUser) => setConfirm({
    title: `Suspend ${u.name}?`,
    text: `${u.name} will not be able to sign in until you reactivate the account. Their data stays untouched.`,
    yes: 'Suspend user', danger: true, icon: 'ban',
    onYes: () => run(() => adminService.toggleSuspendUser(u._id), `${u.name} suspended.`),
  });
  const activate = (u: AdminUser) => run(() => adminService.toggleSuspendUser(u._id), `${u.name} reactivated.`);
  const remove = (u: AdminUser) => setConfirm({
    title: `Delete ${u.name}?`,
    text: 'This permanently deletes the account and all of its data. This cannot be undone.',
    yes: 'Delete user', danger: true, icon: 'trash',
    onYes: () => run(() => adminService.deleteUser(u._id), `${u.name} deleted.`),
  });

  const showSkeleton = loading && firstLoad.current;

  return (
    <div>
      <AdminHead title="Users" text="Everyone with a CareerGPT account. Suspend or delete accounts from here — the admin account is protected.">
        {overall !== null && <span className="adm-count-note"><b>{overall}</b> {overall === 1 ? 'user' : 'users'} + <b>{admins}</b> {admins === 1 ? 'admin' : 'admins'}</span>}
      </AdminHead>

      <div className="adm-filters">
        <div className="adm-search">
          <AIcon name="search" />
          <input className="adm-input" type="search" placeholder="Search by name or email…" aria-label="Search users" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="adm-input" aria-label="Filter by role" value={role} onChange={onFilter(setRole)}>
          <option value="">All roles</option><option value="Admin">Admin</option><option value="User">User</option><option value="Guest">Guest</option>
        </select>
        <select className="adm-input" aria-label="Filter by status" value={status} onChange={onFilter(setStatus)}>
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <select className="adm-input" aria-label="Filter by plan" value={plan} onChange={onFilter(setPlan)}>
          <option value="">All plans</option><option value="free">Free</option><option value="pro">Pro</option><option value="premium">Premium</option>
        </select>
        <select className="adm-input" aria-label="Sort users" value={sort} onChange={onFilter(setSort)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option>
        </select>
      </div>

      <div className="card adm-table-card" aria-busy={loading}>
        {showSkeleton ? (
          <><TableSkeleton /><div style={{ padding: '0 16px 14px' }}><StillLoading /></div></>
        ) : error ? (
          <EmptyState icon="alert" title="Couldn't load users" text="The server didn't answer. Nothing was changed, so try again."
            action={<button type="button" className="btn" onClick={reload}>Retry</button>} />
        ) : users.length === 0 ? (
          <EmptyState icon="users" title="No users match your search" text="Try a different name or email, or clear the filters to see everyone again."
            action={filtersOn ? <button type="button" className="btn ghost" onClick={resetFilters}>Clear search and filters</button> : undefined} />
        ) : (
          <>
            <table className="adm-tbl" aria-label="Users" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              <thead>
                <tr><th>User</th><th>Role</th><th>Plan</th><th>Status</th><th className="adm-col-md">Joined</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isAdmin = u.userRole === 'Admin';
                  return (
                    <tr key={u._id}>
                      <td className="cell-main">
                        <div className="adm-cell-user">
                          <span className={`adm-avatar${isAdmin ? ' amber' : ''}`}>{initials(u.name)}</span>
                          <span><b>{u.name}</b><small>{u.email}</small></span>
                        </div>
                      </td>
                      <td data-label="Role"><Pill tone={isAdmin ? 'amber' : 'grey'}>{u.userRole}</Pill></td>
                      <td data-label="Plan"><PlanPill plan={u.plan} /></td>
                      <td data-label="Status"><Pill tone={u.suspended ? 'red' : 'green'} dot>{u.suspended ? 'Suspended' : 'Active'}</Pill></td>
                      <td data-label="Joined" className="adm-nowrap adm-muted adm-col-md">{formatDay(u.createdAt)}</td>
                      <td data-label="Actions">
                        <div className="adm-row-actions">
                          {isAdmin ? (
                            <span className="adm-protected" title="The admin account cannot be suspended or deleted"><AIcon name="lock" size={15} />Protected</span>
                          ) : (
                            <>
                              {u.suspended ? (
                                <button type="button" className="adm-act teal" onClick={() => activate(u)} disabled={busy} title={`Reactivate ${u.name}`}><AIcon name="check" size={15} />Activate</button>
                              ) : (
                                <button type="button" className="adm-act" onClick={() => suspend(u)} title={`Suspend ${u.name} — they will not be able to sign in`}><AIcon name="ban" size={15} />Suspend</button>
                              )}
                              <button type="button" className="adm-act danger" onClick={() => remove(u)} title={`Delete ${u.name} permanently`}><AIcon name="trash" size={15} />Delete</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pager page={page} pages={pages} pageSize={PAGE_SIZE} total={total} noun="accounts" onPage={setPage} />
          </>
        )}
      </div>

      <ConfirmDialog state={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => confirm && confirm.onYes()} />
    </div>
  );
};

export default AdminUsers;
