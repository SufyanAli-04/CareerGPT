import React, { useCallback, useEffect, useState } from 'react';
import adminService, { type ActivityEvent, type DashboardStats } from '../../services/adminService';
import { AdminHead, AIcon, type AIconName, timeAgo } from '../../components/Light/AdminUI';
import AdminBell from '../../components/Light/AdminBell';
import { ErrorState, StillLoading } from '../../components/Light/PageState';

const EVENT_ICON: Record<ActivityEvent['type'], AIconName> = {
  signup: 'user-plus', resume: 'file', booking: 'calendar', upgrade: 'crown', job: 'briefcase',
};
// Same two rows are highlighted in amber as in the design.
const AMBER_FEATURES = new Set(['Career Chatbot', 'Learning Hub']);

/** Bar chart with whole-number axis, drawn in SVG so it needs no chart library. */
const SignupChart: React.FC<{ data: { label: string; count: number }[] }> = ({ data }) => {
  const max = Math.max(...data.map((d) => d.count), 0);
  const step = Math.max(1, Math.ceil(Math.max(max, 4) / 4));
  const top = step * 4;
  const W = 520, H = 220, L = 40, R = 505, T = 20, B = 190;
  const y = (v: number) => B - ((B - T) * v) / top;
  const slot = (R - L) / data.length;
  const bw = Math.min(34, slot * 0.58);
  const label = `Bar chart of new signups per week: ${data.map((d) => d.count).join(', ')}`;
  return (
    <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <g fontFamily="Inter,sans-serif" fontSize="11" fill="#8a948f">
        {[0, 1, 2, 3, 4].map((i) => <text key={i} x={L - 10} y={y(i * step) + 4} textAnchor="end">{i * step}</text>)}
      </g>
      <g stroke="#efe9dd" strokeWidth="1">
        {[1, 2, 3, 4].map((i) => <line key={i} x1={L} y1={y(i * step)} x2={R} y2={y(i * step)} />)}
      </g>
      <line x1={L} y1={B} x2={R} y2={B} stroke="#d8d0bf" strokeWidth="1.5" />
      {data.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        const h = B - y(d.count);
        return (
          <g key={d.label + i}>
            {d.count > 0 && <rect x={cx - bw / 2} y={y(d.count)} width={bw} height={h} rx="5" fill="#0c6b5e" />}
            {d.count > 0 && <text x={cx} y={y(d.count) - 7} textAnchor="middle" fontFamily="Inter,sans-serif" fontSize="12" fontWeight="700" fill="#095349">{d.count}</text>}
            <text x={cx} y={B + 18} textAnchor="middle" fontFamily="Inter,sans-serif" fontSize="11" fill="#5f6b67">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
};

const DashboardSkeleton: React.FC = () => (
  <div aria-busy="true" aria-label="Loading dashboard">
    <div className="adm-stat-grid">
      {[0, 1, 2, 3].map((i) => (
        <div className="card adm-stat" key={i}>
          <div className="skel" style={{ height: 14, width: '55%' }} />
          <div className="skel" style={{ height: 36, width: '40%', margin: '14px 0 10px' }} />
          <div className="skel" style={{ height: 12, width: '80%' }} />
        </div>
      ))}
    </div>
    <div className="adm-grid2">
      <div className="card adm-panel"><div className="skel" style={{ height: 18, width: '34%' }} /><div className="skel" style={{ height: 190, marginTop: 20 }} /></div>
      <div className="card adm-panel"><div className="skel" style={{ height: 18, width: '40%' }} /><div className="skel" style={{ height: 190, marginTop: 20 }} /></div>
    </div>
  </div>
);

const AdminDashboard: React.FC = () => {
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

  const maxFeature = Math.max(1, ...(stats?.features.map((f) => f.count) ?? [1]));

  return (
    <div>
      <AdminHead title="Admin Dashboard" text="How CareerGPT is doing at a glance — users, plan activity, and recent events.">
        <AdminBell events={events} />
      </AdminHead>

      {loading && !stats && <><DashboardSkeleton /><StillLoading /></>}
      {error && !stats && (
        <ErrorState title="Couldn't load the dashboard" text="The server didn't answer. Your data is safe, so try again in a moment." onRetry={retry} />
      )}

      {stats && (
        <>
          <div className="adm-stat-grid">
            <div className="card adm-stat"><div className="label"><AIcon name="users" />Total users</div><div className="value">{stats.totalUsers}</div><div className="hint">Registered accounts, all time</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="activity" />Active users</div><div className="value">{stats.activeUsers}</div><div className="hint">Signed in during the last 30 days</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="crown" />Premium subscribers</div><div className="value">{stats.premiumPlanUsers}</div><div className="hint">On the Premium plan right now ({stats.proUsers} on Pro)</div></div>
            <div className="card adm-stat"><div className="label"><AIcon name="card" />Demo revenue</div><div className="value">${stats.demoRevenue}</div><div className="hint">Stripe test mode — no real charges are processed</div></div>
          </div>

          <div className="adm-grid2">
            <div className="card adm-panel">
              <h2>New signups</h2>
              <p className="sub">Accounts created per week, last 8 weeks</p>
              <SignupChart data={stats.weeklySignups} />
            </div>
            <div className="card adm-panel">
              <h2>Feature usage</h2>
              <p className="sub">Total uses across all users, all time</p>
              {stats.features.map((f) => (
                <div className="adm-usage-row" key={f.name}>
                  <span>{f.name}</span>
                  <span className="track"><span className={`fill${AMBER_FEATURES.has(f.name) ? ' amber' : ''}`} style={{ width: `${Math.round((f.count / maxFeature) * 100)}%` }} /></span>
                  <span className="n">{f.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="adm-counter-grid">
            <div className="card adm-counter"><div className="ic"><AIcon name="file" size={20} /></div><div><b>{stats.totalResumes}</b><span>Resume analyses</span></div></div>
            <div className="card adm-counter"><div className="ic"><AIcon name="target" size={20} /></div><div><b>{stats.totalJobMatches}</b><span>Job matches</span></div></div>
            <div className="card adm-counter"><div className="ic amber"><AIcon name="map" size={20} /></div><div><b>{stats.totalRoadmaps}</b><span>Roadmaps generated</span></div></div>
            <div className="card adm-counter"><div className="ic"><AIcon name="mic" size={20} /></div><div><b>{stats.totalInterviews}</b><span>Mock interviews</span></div></div>
          </div>

          <div className="card adm-panel">
            <h2>Recent activity</h2>
            <p className="sub">Latest events across the platform</p>
            {events.length === 0 ? (
              <p className="adm-quiet">Nothing has happened yet. New signups, analyses and bookings will show up here.</p>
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
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
