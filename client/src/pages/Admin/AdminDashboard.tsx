import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import adminService, { type ActivityEvent, type DashboardStats } from '../../services/adminService';
import { AdminHead, AIcon, type AIconName, timeAgo } from '../../components/Light/AdminUI';
import AdminBell from '../../components/Light/AdminBell';
import { ErrorState, PageSkeleton } from '../../components/Light/PageState';

const EVENT_ICON: Record<ActivityEvent['type'], AIconName> = {
  signup: 'user-plus', resume: 'file', booking: 'calendar', upgrade: 'crown', job: 'briefcase',
};
// Same two rows are highlighted in amber as in the design.
const AMBER_FEATURES = new Set(['Career Chatbot', 'Learning Hub']);

/** A compact empty state: icon, one line, optional action. Never taller than it needs to be. */
const Quiet: React.FC<{ icon: AIconName; text: string; children?: React.ReactNode }> = ({ icon, text, children }) => (
  <div className="adm-quiet">
    <span className="adm-quiet-ic"><AIcon name={icon} size={18} /></span>
    <p>{text}</p>
    {children}
  </div>
);

/** Bar chart of the last 14 days with a whole-number axis, drawn in SVG so it needs no chart library. */
const SignupChart: React.FC<{ data: { label: string; count: number }[] }> = ({ data }) => {
  const max = Math.max(...data.map((d) => d.count), 0);
  const step = Math.max(1, Math.ceil(Math.max(max, 4) / 4));
  const top = step * 4;
  const W = 560, H = 214, L = 34, R = 548, T = 18, B = 184;
  const y = (v: number) => B - ((B - T) * v) / top;
  const slot = (R - L) / data.length;
  const bw = Math.min(26, slot * 0.58);
  const label = `Bar chart of new signups per day for the last 14 days: ${data.map((d) => d.count).join(', ')}`;
  return (
    <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <g fontFamily="Inter,sans-serif" fontSize="11" fill="#8a948f">
        {[0, 1, 2, 3, 4].map((i) => <text key={i} x={L - 9} y={y(i * step) + 4} textAnchor="end">{i * step}</text>)}
      </g>
      <g stroke="#efe9dd" strokeWidth="1">
        {[1, 2, 3, 4].map((i) => <line key={i} x1={L} y1={y(i * step)} x2={R} y2={y(i * step)} />)}
      </g>
      <line x1={L} y1={B} x2={R} y2={B} stroke="#d8d0bf" strokeWidth="1.5" />
      {data.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        return (
          <g key={d.label + i}>
            {d.count > 0 && <rect x={cx - bw / 2} y={y(d.count)} width={bw} height={B - y(d.count)} rx="5" fill="#0c6b5e" />}
            {d.count > 0 && <text x={cx} y={y(d.count) - 6} textAnchor="middle" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" fill="#095349">{d.count}</text>}
            {i % 2 === 1 && <text x={cx} y={B + 18} textAnchor="middle" fontFamily="Inter,sans-serif" fontSize="11" fill="#5f6b67">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
};

const PlanMix: React.FC<{ mix: DashboardStats['planMix'] }> = ({ mix }) => {
  const total = mix.free + mix.pro + mix.premium;
  if (total === 0) return <Quiet icon="users" text="No user accounts yet." />;
  const rows: { key: string; name: string; n: number; cls: string }[] = [
    { key: 'free', name: 'Free', n: mix.free, cls: 'free' },
    { key: 'pro', name: 'Pro', n: mix.pro, cls: 'pro' },
    { key: 'premium', name: 'Premium', n: mix.premium, cls: 'premium' },
  ];
  return (
    <>
      <div className="adm-mixbar" role="img" aria-label={`Free ${mix.free}, Pro ${mix.pro}, Premium ${mix.premium}`}>
        {rows.filter((r) => r.n > 0).map((r) => <i key={r.key} className={r.cls} style={{ flexGrow: r.n }} />)}
      </div>
      <ul className="adm-mixkey">
        {rows.map((r) => <li key={r.key}><i className={r.cls} />{r.name}<b>{r.n}</b></li>)}
      </ul>
    </>
  );
};

const money = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  const retry = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    Promise.all([adminService.getDashboardStats(), adminService.getActivity()])
      .then(([s, a]) => {
        if (!alive) return;
        setStats(s.data.stats);
        setEvents(a.data.events ?? []);
      })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [tick]);

  // One loading stage: the same skeleton the route shows while this page's code loads, so nothing changes in between.
  if (loading && !stats && !error) return <PageSkeleton variant="admin-dash" />;

  const maxFeature = Math.max(1, ...(stats?.features.map((f) => f.count) ?? [1]));
  const signupsTotal = stats?.dailySignups.reduce((n, d) => n + d.count, 0) ?? 0;
  const att = stats?.attention;
  const attention = att
    ? [
        { n: att.pendingBookings, icon: 'calendar' as AIconName, text: att.pendingBookings === 1 ? 'session booking waiting for approval' : 'session bookings waiting for approval', to: '/admin/bookings' },
        { n: att.draftJobs + att.expiredJobs, icon: 'briefcase' as AIconName, text: att.draftJobs + att.expiredJobs === 1 ? 'job that is draft or expired' : 'jobs that are draft or expired', to: '/admin/jobs' },
        { n: att.suspendedUsers, icon: 'ban' as AIconName, text: att.suspendedUsers === 1 ? 'suspended user' : 'suspended users', to: '/admin/users' },
      ].filter((r) => r.n > 0)
    : [];

  return (
    <div>
      <AdminHead title="Admin Dashboard" text="How CareerGPT is doing at a glance — users, plan activity, and recent events.">
        <AdminBell events={events} />
      </AdminHead>

      {error && !stats && (
        <ErrorState title="Couldn't load the dashboard" text="The server didn't answer. Your data is safe, so try again in a moment." onRetry={retry} />
      )}

      {stats && (
        <>
          <div className="adm-stat-grid">
            <div className="card adm-stat"><div className="label"><AIcon name="users" />Total users</div><div className="value">{stats.totalUsers}</div><div className="hint">Registered accounts, plus {stats.adminAccounts} admin {stats.adminAccounts === 1 ? 'account' : 'accounts'}</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="activity" />Active users</div><div className="value">{stats.activeUsers}</div><div className="hint">Signed in during the last 7 days</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="crown" />Premium users</div><div className="value">{stats.premiumUsers}</div><div className="hint">{stats.premiumPlanUsers} on Premium, {stats.proUsers} on Pro</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="card" />Demo revenue</div><div className="value">{money(stats.demoRevenue)}</div><div className="hint">Paid so far in Stripe test mode, no real charges. About {money(stats.demoRunRate)} a month from current plans.{stats.demoEstimatedAccounts > 0 && ` ${stats.demoEstimatedAccounts} estimated from plan price.`}</div></div>
          </div>

          <div className="adm-row wide-left">
            <div className="card adm-panel">
              <h2>New signups</h2>
              <p className="sub">Accounts created per day, last 14 days</p>
              {signupsTotal === 0 ? <Quiet icon="user-plus" text="No signups in the last 14 days." /> : <SignupChart data={stats.dailySignups} />}
            </div>
            <div className="card adm-panel">
              <h2>Feature usage</h2>
              <p className="sub">Total uses across all users, all time</p>
              <div className="adm-usage">
                {stats.features.map((f) => (
                  <div className="adm-usage-row" key={f.name}>
                    <span>{f.name}</span>
                    <span className="track"><span className={`fill${AMBER_FEATURES.has(f.name) ? ' amber' : ''}`} style={{ width: `${Math.round((f.count / maxFeature) * 100)}%` }} /></span>
                    <span className="n">{f.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="adm-row wide-left">
            <div className="card adm-panel">
              <div className="adm-panel-head">
                <div><h2>Recent activity</h2><p className="sub">Latest signups, upgrades and bookings</p></div>
                <Link to="/admin/users" className="adm-link">View users</Link>
              </div>
              {events.length === 0 ? (
                <Quiet icon="activity" text="Nothing has happened yet. Signups, analyses and bookings will show up here." />
              ) : (
                <ul className="adm-activity">
                  {events.slice(0, 6).map((e, i) => (
                    <li key={`${e.at}-${i}`}>
                      <span className="adm-aic"><AIcon name={EVENT_ICON[e.type]} size={16} /></span>
                      <p><b>{e.name}</b> {e.text}</p>
                      <time dateTime={e.at}>{timeAgo(e.at)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="card adm-panel adm-attn-card">
              <h2>Needs attention</h2>
              <p className="sub">Things waiting on you</p>
              {attention.length === 0 ? (
                <Quiet icon="check" text="Nothing needs attention right now." />
              ) : (
                <ul className="adm-attn">
                  {attention.map((r) => (
                    <li key={r.to}>
                      <Link to={r.to}>
                        <span className="adm-aic"><AIcon name={r.icon} size={16} /></span>
                        <span className="adm-attn-txt"><b>{r.n}</b> {r.text}</span>
                        <span className="adm-attn-go">Review</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="adm-panel-foot"><button type="button" className="btn ghost" onClick={() => navigate('/admin/jobs', { state: { openAdd: true } })}><AIcon name="plus" size={16} />Add job</button></div>
            </div>
          </div>

          <div className="adm-row thirds">
            <div className="card adm-panel">
              <h2>Plan mix</h2>
              <p className="sub">Accounts on each plan</p>
              <PlanMix mix={stats.planMix} />
            </div>
            <div className="card adm-panel">
              <div className="adm-panel-head"><div><h2>Jobs</h2><p className="sub">Listings in Job Matcher</p></div><Link to="/admin/jobs" className="adm-link">Manage</Link></div>
              {stats.jobs.total === 0 ? (
                <Quiet icon="briefcase" text="No job listings yet." />
              ) : (
                <div className="adm-figs">
                  <div><b>{stats.jobs.live}</b><span>Live</span></div>
                  <div><b>{stats.jobs.draft}</b><span>Draft</span></div>
                  <div><b>{stats.jobs.expired}</b><span>Expired</span></div>
                </div>
              )}
            </div>
            <div className="card adm-panel">
              <div className="adm-panel-head"><div><h2>Session bookings</h2><p className="sub">All requests so far</p></div><Link to="/admin/bookings" className="adm-link">Manage</Link></div>
              {stats.bookings.total === 0 ? (
                <Quiet icon="calendar" text="No session bookings yet." />
              ) : (
                <div className="adm-figs four">
                  <div><b>{stats.bookings.pending}</b><span>Pending</span></div>
                  <div><b>{stats.bookings.upcoming}</b><span>Upcoming</span></div>
                  <div><b>{stats.bookings.completed}</b><span>Done</span></div>
                  <div><b>{stats.bookings.cancelled}</b><span>Cancelled</span></div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
