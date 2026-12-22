import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/helpers';
import { resumeService } from '../../services/resumeService';
import { getRoadmaps } from '../../services/roadmapService';
import { ICONS } from '../../components/Light/icons';
import { TOOLS } from '../../components/Light/SideNav';
import NotificationBell from '../../components/Light/NotificationBell';
import { SampleReport } from '../../components/Light';
import { usageService, type UsageResponse } from '../../services/usageService';
import { PLANS, normalizePlan } from '../../config/plans';

const getRelativeTime = (dateString: string) => {
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins !== 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  return `${days} day${days !== 1 ? 's' : ''} ago`;
};

const ProgressTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background: '#fff', border: '1px solid #e2dbcd', borderRadius: 10, padding: '8px 12px', fontSize: 13, boxShadow: '0 8px 24px rgba(23,32,30,.12)' }}>
      <b>{d.name}</b>
      <div style={{ color: '#5f6b67' }}>ATS score: {d.score}</div>
      {d.fileName && <div style={{ color: '#8a948f', fontSize: 11.5, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.fileName}</div>}
    </div>
  );
};

const QUICK = [
  { label: 'Analyze resume', hint: 'Upload a PDF, get a score', to: '/resume', icon: ICONS.resume },
  { label: 'Practice interview', hint: 'Role-based mock questions', to: '/interview', icon: ICONS.interview },
  { label: 'View roadmap', hint: 'Your next skills, in order', to: '/roadmap', icon: ICONS.roadmap },
  { label: 'Chat with AI', hint: 'Ask about your career', to: '/chatbot', icon: ICONS.chat },
];

const DashboardContent: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<any[]>([]);
  const [roadmaps, setRoadmaps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResume, setSelectedResume] = useState<any | null>(null);
  const [query, setQuery] = useState('');
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const [resResume, resRoadmap] = await Promise.all([
          resumeService.getAll(),
          getRoadmaps(),
        ]);
        // Usage is a nice-to-have: if it fails, the dashboard still renders with the plan's default limit.
        usageService.get().then((r) => setUsage(r.data)).catch(() => undefined);
        if (resResume.data && resResume.data.resumes) {
          setResumes(resResume.data.resumes);
        }
        if (resRoadmap && resRoadmap.roadmaps) {
          setRoadmaps(resRoadmap.roadmaps);
        }
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [reloadTick]);

  // Compute stats
  const cvCount = resumes.length;
  // Resume analyses used this billing month, against the plan's limit (from the server, not guessed here).
  const analyzedCount = usage?.usage.resumeAnalyses.used ?? 0;
  const planLimit: number | null = usage ? usage.usage.resumeAnalyses.limit : PLANS[normalizePlan(user?.plan)].quotas.resumeAnalyses;
  const planLimitFinite = typeof planLimit === 'number' && Number.isFinite(planLimit) ? planLimit : null;
  const limitText = planLimitFinite === null ? 'unlimited' : String(planLimitFinite);

  // Dynamic calculations for badge info & positive/negative/neutral colors
  // 1. CVs Uploaded change badge (new uploads in the last 7 days)
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const uploadedThisWeek = resumes.filter((r) => new Date(r.createdAt) >= oneWeekAgo).length;
  const cvChangeText = uploadedThisWeek > 0 ? `+${uploadedThisWeek} this week` : '0 new';

  // 2. Analyzed usage level color indicator (red when limit is reached/full, green when safe)
  const usagePercentage = planLimitFinite ? Math.round((analyzedCount / planLimitFinite) * 100) : 0;
  const analyzedChangeText = planLimitFinite ? `${usagePercentage}% used` : 'No cap';
  let analyzedChangeColor: 'green' | 'yellow' | 'red' = 'green';
  if (usagePercentage >= 100) {
    analyzedChangeColor = 'red';
  } else if (usagePercentage >= 80) {
    analyzedChangeColor = 'yellow';
  }

  // 3. Roadmaps change badge
  const roadmapsCount = roadmaps.length;
  const roadmapsChangeText = roadmapsCount > 0 ? `+${roadmapsCount} total` : '0 active';

  // 4. Last Upload change badge
  let lastUploadValue = 'N/A';
  let lastUploadChange = 'Inactive';
  if (resumes.length > 0) {
    lastUploadValue = getRelativeTime(resumes[0].createdAt);
    lastUploadChange = 'Active';
  }

  // Calculate ATS Score Progression from oldest to newest
  const sortedResumesForProgression = [...resumes]
    .filter((r) => r.aiAnalysis?.overallScore)
    .reverse();

  const scoreProgressionData = sortedResumesForProgression.map((r, idx) => ({
    name: `CV #${idx + 1}`,
    score: r.aiAnalysis?.overallScore || 0,
    fileName: r.fileName,
  }));

  // Fallback if 0 or 1 CV is present to draw a clean line
  if (scoreProgressionData.length === 0) {
    scoreProgressionData.push({ name: 'Start', score: 0, fileName: 'No CVs uploaded yet' });
  } else if (scoreProgressionData.length === 1) {
    scoreProgressionData.unshift({ name: 'Baseline', score: 40, fileName: 'System Baseline' });
  }

  const cvRecords = resumes.map((r) => ({
    id: r._id,
    filename: r.fileName,
    uploadedDate: r.createdAt,
    status: r.aiAnalysis ? 'analyzed' : 'pending',
    score: r.aiAnalysis?.overallScore || 0,
    rawResumeData: r,
  }));

  const latestAnalyzed = resumes.find((r) => r.aiAnalysis);
  const latestScore: number | undefined = latestAnalyzed?.aiAnalysis?.overallScore;
  const fixFirst: string[] = (latestAnalyzed?.aiAnalysis?.suggestions || []).slice(0, 3).map((x: any) => x.title).filter(Boolean);
  const q = query.trim().toLowerCase();
  const matches = q ? TOOLS.filter((t) => t.label.toLowerCase().includes(q)) : [];
  const firstName = user?.name?.split(' ')[0] || 'there';
  const hasChart = scoreProgressionData.length > 1 || (scoreProgressionData[0]?.score ?? 0) > 0;
  const rm = selectedResume?.aiAnalysis;

  return (
    <>
      <div className="dash-head">
        <div>
          <h2>Welcome back, {firstName}</h2>
          <p className="sub">
            {loading ? 'Loading your reports…'
              : loadError ? "We couldn't load your reports just now."
              : latestScore !== undefined
                ? `Your latest resume scored ${latestScore}/100${user?.targetRole ? ` for ${user.targetRole}` : ''}. ${fixFirst.length ? `${fixFirst.length} fix${fixFirst.length > 1 ? 'es' : ''} to make first.` : 'Nice work.'}`
                : 'Upload your resume to get your first score and a list of what to fix.'}
          </p>
        </div>
        <div className="head-actions">
          <label className="search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.8-3.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <input
              type="text" placeholder="Search tools…" aria-label="Search tools" value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && matches[0]) navigate(matches[0].to); }}
            />
          </label>
          <NotificationBell />
          <button className="btn btn-teal" onClick={() => navigate('/resume')}>Analyze resume</button>
        </div>
      </div>

      {loadError && (
        <div className="banner error show" role="alert" style={{ marginBottom: 16, alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Couldn't load your dashboard data. Your reports and roadmaps are safe, we just couldn't reach the server.</span>
          <button className="btn btn-outline" type="button" onClick={() => setReloadTick((n) => n + 1)}>Retry</button>
        </div>
      )}
      <div className="stats">
        <div className="stat"><span className="ic">{ICONS.resume}</span><b>{loading ? '…' : cvCount}</b><span>CVs uploaded</span><span className={`delta${uploadedThisWeek ? '' : ' flat'}`}>{cvChangeText}</span></div>
        <div className="stat"><span className="ic">{ICONS.interview}</span><b>{loading ? '…' : `${analyzedCount}/${limitText}`}</b><span>Analyses used</span><span className={`delta${analyzedChangeColor === 'green' ? '' : ' flat'}`} style={analyzedChangeColor === 'red' ? { color: 'var(--red)' } : analyzedChangeColor === 'yellow' ? { color: 'var(--amber)' } : undefined}>{analyzedChangeText}</span></div>
        <div className="stat"><span className="ic">{ICONS.roadmap}</span><b>{loading ? '…' : roadmapsCount}</b><span>Roadmaps generated</span><span className={`delta${roadmapsCount ? '' : ' flat'}`}>{roadmapsChangeText}</span></div>
        <div className="stat"><span className="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" /><path d="M12 7v5l3.5 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></span><b>{loading ? '…' : lastUploadValue}</b><span>Last upload</span><span className={`delta${lastUploadChange === 'Active' ? '' : ' flat'}`}>{lastUploadChange}</span></div>
      </div>

      <div className="dash-grid">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div><h3>ATS score progression</h3><p className="card-sub">How your resume score changed with each upload</p></div></div>
            {hasChart ? (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scoreProgressionData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="tealFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0c6b5e" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0c6b5e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2dbcd" vertical={false} />
                    <XAxis dataKey="name" stroke="#8a948f" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} stroke="#8a948f" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip content={<ProgressTooltip />} />
                    <Area type="monotone" dataKey="score" stroke="#0c6b5e" strokeWidth={2.5} fill="url(#tealFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="empty">
                <span className="ic">{ICONS.resume}</span>
                <b>No scores yet</b>
                <p>Analyze your first resume and your score history will show up here.</p>
                <button className="btn btn-teal" onClick={() => navigate('/resume')}>Analyze my resume</button>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <div><h3>Uploaded CVs</h3><p className="card-sub">{loading ? '…' : `${cvCount} uploaded · ${analyzedCount} of ${limitText} analyses used this month`}</p></div>
              <button className="card-link" onClick={() => navigate('/resume')}>+ Upload CV</button>
            </div>
            {cvRecords.length ? (
              <div className="cv-list">
                {cvRecords.map((cv) => {
                  const done = cv.status === 'analyzed';
                  return (
                    <div
                      key={cv.id}
                      className={`cv-row${done ? ' clickable' : ''}`}
                      role={done ? 'button' : undefined}
                      tabIndex={done ? 0 : undefined}
                      onClick={() => done && setSelectedResume(cv.rawResumeData)}
                      onKeyDown={(e) => { if (done && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSelectedResume(cv.rawResumeData); } }}
                    >
                      <span className="ic">{ICONS.resume}</span>
                      <span className="meta"><b>{cv.filename}</b><span>Uploaded {formatDate(cv.uploadedDate)}</span></span>
                      {done ? <span className="sc"><b>{cv.score}</b><span>Score</span></span> : <span className="pill">Pending</span>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty">
                <span className="ic">{ICONS.resume}</span>
                <b>Nothing here yet</b>
                <p>Run your first resume analysis and it will show up here with its score.</p>
                <button className="btn btn-teal" onClick={() => navigate('/resume')}>Analyze my resume</button>
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><div><h3>Latest report</h3><p className="card-sub">{latestAnalyzed ? latestAnalyzed.fileName : 'No analysis yet'}</p></div></div>
            {latestAnalyzed ? (
              <SampleReport
                flat
                title="Resume score"
                role={user?.targetRole ? `Target: ${user.targetRole}` : 'Latest analysis'}
                score={latestScore ?? 0}
                bars={[
                  { name: 'Content', pct: latestAnalyzed.aiAnalysis.contentQuality || 0 },
                  { name: 'Formatting', pct: latestAnalyzed.aiAnalysis.formatting || 0, amber: (latestAnalyzed.aiAnalysis.formatting || 0) < 70 },
                  { name: 'Keywords', pct: latestAnalyzed.aiAnalysis.keywordMatch || 0, amber: (latestAnalyzed.aiAnalysis.keywordMatch || 0) < 70 },
                ]}
                chipLabel="Fix first"
                chips={fixFirst.length ? fixFirst : ['Nothing urgent']}
              />
            ) : (
              <div className="empty">
                <span className="ic">{ICONS.resume}</span>
                <b>No report yet</b>
                <p>Your score, breakdown and the first things to fix appear here.</p>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head"><div><h3>{q ? 'Search results' : 'Quick actions'}</h3><p className="card-sub">{q ? `Tools matching “${query.trim()}”` : 'Jump straight into a tool'}</p></div></div>
            {q && !matches.length ? (
              <p className="no-match">No tool matches “{query.trim()}”.</p>
            ) : (
              <div className="quick">
                {(q ? matches.map((t) => ({ label: t.label, hint: 'Open tool', to: t.to, icon: t.icon })) : QUICK).map((a) => (
                  <button key={a.to} onClick={() => navigate(a.to)}>
                    <span className="ic">{a.icon}</span>
                    <span><b>{a.label}</b><span>{a.hint}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedResume && rm && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Resume report" onClick={() => setSelectedResume(null)}>
          <div className="report-modal" onClick={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => setSelectedResume(null)} aria-label="Close report">✕</button>
            <span className="mono" style={{ color: 'var(--teal-dark)' }}>ATS resume report</span>
            <h2>{selectedResume.fileName}</h2>
            <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>Analyzed on {formatDate(selectedResume.createdAt)}</p>
            <SampleReport
              flat
              title={rm.overallScore >= 80 ? 'Strong resume' : rm.overallScore >= 60 ? 'Good baseline' : 'Needs work'}
              role={rm.overallScore >= 80 ? 'High chance of passing ATS.' : rm.overallScore >= 60 ? 'Apply the suggestions below to boost it.' : 'Fix the key areas below first.'}
              score={rm.overallScore || 0}
              bars={[
                { name: 'Content', pct: rm.contentQuality || 0 },
                { name: 'Formatting', pct: rm.formatting || 0, amber: (rm.formatting || 0) < 70 },
                { name: 'Keywords', pct: rm.keywordMatch || 0, amber: (rm.keywordMatch || 0) < 70 },
              ]}
              chipLabel="Detected skills"
              chips={(rm.skills || []).slice(0, 10).length ? (rm.skills || []).slice(0, 10) : ['None detected']}
            />
            <div className="rm-cols">
              <div className="rm-box">
                <h4>Key strengths</h4>
                {rm.strengths?.length ? <ul>{rm.strengths.map((t: string, i: number) => <li key={i}>{t}</li>)}</ul> : <p className="no-match">None highlighted yet.</p>}
              </div>
              <div className="rm-box bad">
                <h4>Areas to improve</h4>
                {rm.weaknesses?.length ? <ul>{rm.weaknesses.map((t: string, i: number) => <li key={i}>{t}</li>)}</ul> : <p className="no-match">None flagged. Great work.</p>}
              </div>
            </div>
            {rm.suggestions?.length > 0 && (
              <div className="rm-box" style={{ marginTop: 14 }}>
                <h4>Suggestions</h4>
                {rm.suggestions.map((sg: any, i: number) => (
                  <div className="rm-sug" key={i}>
                    <b>{sg.title}</b>{sg.priority ? <span className="pill" style={{ marginLeft: 8 }}>{sg.priority}</span> : null}
                    <p>{sg.detail}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="rm-actions">
              <button className="btn btn-ghost btn-cancel" onClick={() => setSelectedResume(null)}>Close</button>
              <button className="btn btn-teal" onClick={() => { setSelectedResume(null); navigate('/resume'); }}>Go to Resume page</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardContent;
