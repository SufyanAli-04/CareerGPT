import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { jobsService, type JobMatchResult, type ResumeJobProfile } from '../../services/jobsService';
import { errorToast, successToast, warningToast } from '../../utils/toast';
import { isQuotaError } from '../../utils/helpers';
import { useAuth } from '../../context/AuthContext';
import AppShell from '../../components/Light/AppShell';
import { Empty, Spinner } from '../../components/Light/ui';
import { ICONS } from '../../components/Light/icons';

type JobsLocationState = {
  autoFillProfile?: ResumeJobProfile;
  autoSearch?: boolean;
  fromResume?: boolean;
  restoreJobsState?: boolean;
};

const parseSkills = (value: string): string[] =>
  [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];

const Jobs: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state || {}) as JobsLocationState;
  const initRef = React.useRef(false);

  const [skillsInput, setSkillsInput] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [experience, setExperience] = useState('');
  const [results, setResults] = useState<JobMatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [tab, setTab] = useState<'find' | 'saved'>('find');
  const [resumeProfile, setResumeProfile] = useState<ResumeJobProfile | null | undefined>(undefined);
  const savedKey = `careergpt_saved_jobs_${user?._id || 'anon'}`;
  const [saved, setSaved] = useState<JobMatchResult[]>(() => {
    try { return JSON.parse(localStorage.getItem(savedKey) || '[]'); } catch { return []; }
  });
  const savedIds = useMemo(() => new Set(saved.map((j) => j.id)), [saved]);
  const toggleSave = (job: JobMatchResult) =>
    setSaved((cur) => {
      const next = cur.some((j) => j.id === job.id) ? cur.filter((j) => j.id !== job.id) : [job, ...cur];
      localStorage.setItem(savedKey, JSON.stringify(next));
      return next;
    });

  // Does this user have an analyzed resume to match against?
  useEffect(() => {
    jobsService.getResumeProfile()
      .then((r) => setResumeProfile(r.data.profile || null))
      .catch(() => setResumeProfile(null));
  }, []);

  const clearFormFields = () => {
    setSkillsInput('');
    setTargetRole('');
    setExperience('');
    setResults([]);
    setErrorMessage('');
    setHasSearched(false);
    setExpandedId(null);
    sessionStorage.removeItem('careergpt_jobs_last_auto_search');
  };

  const applyProfile = (profile: ResumeJobProfile) => {
    setSkillsInput(profile.skills.join(', '));
    setTargetRole(profile.targetRole || '');
    setExperience(String(profile.experience ?? 0));
  };

  const inFlightMatches = React.useRef<Record<string, Promise<any> | null>>({});

  const executeMatch = async (
    payload: { skills: string[]; targetRole: string; experience: number },
    opts?: { showValidationToast?: boolean }
  ) => {
    const { skills, targetRole: role, experience: years } = payload;

    if (!skills.length || !role.trim() || Number.isNaN(years) || years < 0) {
      if (opts?.showValidationToast !== false) {
        warningToast('Please fill skills, target role, and valid years of experience.');
      }
      return;
    }

    setLoading(true);
    setExpandedId(null);
    setErrorMessage('');
    setHasSearched(true);

    const payloadKey = JSON.stringify({ skills, role: role.trim(), years: Math.round(years) });

    try {
      if (inFlightMatches.current[payloadKey]) {
        const res = await inFlightMatches.current[payloadKey];
        const matchedJobs = res.data.jobs || [];
        setResults(matchedJobs);
        sessionStorage.setItem('careergpt_jobs_results', JSON.stringify(matchedJobs));
        sessionStorage.setItem('careergpt_jobs_inputs', JSON.stringify({ skills, role: role.trim(), years }));
        if (matchedJobs.length === 0) warningToast('No data');
        else successToast('Jobs matched successfully ✅', 'jobs-matched-success');
        return;
      }

      const promise = jobsService.matchJobs({
        skills,
        targetRole: role.trim(),
        experience: Math.round(years),
      });

      inFlightMatches.current[payloadKey] = promise;

      const res = await promise;
      const matchedJobs = res.data.jobs || [];
      setResults(matchedJobs);
      sessionStorage.setItem('careergpt_jobs_results', JSON.stringify(matchedJobs));
      sessionStorage.setItem('careergpt_jobs_inputs', JSON.stringify({ skills, role: role.trim(), years }));
      if (matchedJobs.length === 0) {
        warningToast('No data');
      } else {
        successToast('Jobs matched successfully ✅', 'jobs-matched-success');
      }
    } catch (error: any) {
      setResults([]);
      if (isQuotaError(error)) { setHasSearched(false); return; }
      const message = error?.response?.data?.message || 'Failed to match jobs. Please try again.';
      setErrorMessage(message);
      errorToast(message, 'jobs-match-error');
    } finally {
      delete inFlightMatches.current[payloadKey];
      setLoading(false);
    }
  };

  const runMatch = async (opts?: { showValidationToast?: boolean }) => {
    const skills = parseSkills(skillsInput);
    const experienceNum = Number(experience);
    await executeMatch(
      {
        skills,
        targetRole,
        experience: experienceNum,
      },
      opts
    );
  };

  useEffect(() => {
    if (navState.fromResume) {
      sessionStorage.setItem('careergpt_jobs_from_resume', 'true');
    }

    if (navState.autoFillProfile) {
      initRef.current = false;
    }

    if (initRef.current) return;
    initRef.current = true;

    const init = async () => {
      if (navState.restoreJobsState) {
        try {
          const storedResults = sessionStorage.getItem('careergpt_jobs_results');
          const storedInputs = sessionStorage.getItem('careergpt_jobs_inputs');
          if (storedResults && storedInputs) {
            setResults(JSON.parse(storedResults));
            const inputs = JSON.parse(storedInputs);
            setSkillsInput(inputs.skills.join(', '));
            setTargetRole(inputs.role);
            setExperience(String(inputs.years));
            setHasSearched(true);
            return;
          }
        } catch (e) {}
      }

      if (navState.autoFillProfile) {
        clearFormFields();
        try {
          const profileKey = JSON.stringify(navState.autoFillProfile || {});
          const lastKey = sessionStorage.getItem('careergpt_jobs_last_auto_search');
          if (lastKey === profileKey) {
            applyProfile(navState.autoFillProfile);
            return;
          }
          sessionStorage.setItem('careergpt_jobs_last_auto_search', profileKey);
        } catch (e) {
        }
        applyProfile(navState.autoFillProfile);

        if (navState.autoSearch) {
          await executeMatch(
            {
              skills: navState.autoFillProfile.skills,
              targetRole: navState.autoFillProfile.targetRole,
              experience: navState.autoFillProfile.experience,
            },
            { showValidationToast: false }
          );
        }

        return;
      }

      clearFormFields();
      sessionStorage.removeItem('careergpt_jobs_profile');
      sessionStorage.removeItem('careergpt_jobs_from_resume');
    };

    void init();
  }, [location]);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const shown = tab === 'saved' ? saved : results;
  const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <AppShell>
      <div className="main-head">
        <div>
          <h2>Job Matcher</h2>
          <p>Roles matched against your skills and target role, ranked by fit.</p>
        </div>
        <div className="spacer" />
        {(navState.fromResume || sessionStorage.getItem('careergpt_jobs_from_resume') === 'true') && (
          <button type="button" className="btn ghost" onClick={() => navigate('/resume', { state: { restoreResumeState: true } })}>Back to Resume</button>
        )}
        <div className="seg" role="group" aria-label="Job views">
          <button type="button" aria-pressed={tab === 'find'} onClick={() => setTab('find')}>Find matches</button>
          <button type="button" aria-pressed={tab === 'saved'} onClick={() => setTab('saved')}>Saved ({saved.length})</button>
        </div>
      </div>

      <div className="stack">
        {resumeProfile === undefined && (
          <div className="loading-card" aria-busy="true" aria-label="Checking your resume" style={{ minHeight: 86 }}>
            <div className="skel short" /><div className="skel mid" />
          </div>
        )}
        {resumeProfile === null && (
          <div className="banner">
            <div className="grow">
              <h3>Add your resume to get matched</h3>
              <p>Analyze your resume first and this page can fill in your real skills for you. You can also type them in below.</p>
            </div>
            <button className="btn" type="button" onClick={() => navigate('/resume')}>Go to Resume Analyzer</button>
          </div>
        )}

        {tab === 'find' && (
          <form className="card" onSubmit={(e) => { e.preventDefault(); void runMatch(); }}>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>What should we match?</h3>
              {resumeProfile && (
                <button type="button" className="btn ghost small" onClick={() => applyProfile(resumeProfile)}>Use my resume</button>
              )}
            </div>
            <div className="grid2">
              <div className="field">
                <label htmlFor="jm-skills">Skills <span className="opt">(comma-separated)</span></label>
                <input id="jm-skills" className="input" type="text" value={skillsInput} onChange={(e) => setSkillsInput(e.target.value)} placeholder="React, TypeScript, Node.js" />
              </div>
              <div className="field">
                <label htmlFor="jm-role">Target role</label>
                <input id="jm-role" className="input" type="text" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="Frontend Developer" />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="jm-exp">Years of experience</label>
                <input id="jm-exp" className="input" type="number" min="0" value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="2" />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" className="btn" style={{ width: '100%' }} disabled={loading}>{loading && <Spinner />}{loading ? 'Matching…' : 'Find best jobs'}</button>
              </div>
            </div>
          </form>
        )}

        {tab === 'find' && loading && (
          <div className="card" style={{ textAlign: 'center', padding: '34px 20px' }}>
            <span className="spinner on" style={{ width: 28, height: 28, borderWidth: 3, borderColor: 'var(--teal-line)', borderTopColor: 'var(--teal)' }} />
            <p style={{ margin: '12px 0 0', color: 'var(--muted)', fontWeight: 600 }}>Matching jobs…</p>
          </div>
        )}

        {tab === 'find' && !loading && errorMessage && (
          <div className="card" style={{ borderColor: '#e5b3af', background: 'var(--red-soft)' }}>
            <h3 style={{ color: 'var(--red)' }}>Unable to fetch jobs</h3>
            <p className="hint">{errorMessage}</p>
          </div>
        )}

        {tab === 'find' && !loading && !hasSearched && !errorMessage && (
          <Empty icon={ICONS.jobs} title="Search to find your best matches" text="Enter your skills, target role and years of experience above. We score each role by how well your skills fit." />
        )}

        {tab === 'find' && !loading && hasSearched && !errorMessage && results.length === 0 && (
          <Empty title="No matching roles found" text="Try a broader role, different skills, or update your resume and search again." />
        )}

        {tab === 'saved' && saved.length === 0 && (
          <Empty icon={ICONS.jobs} title="No saved jobs yet" text="Tap Save on any match and it will wait for you here. Saved jobs are stored on this device." />
        )}

        {shown.length > 0 && !loading && (
          <>
            <div className="row-between">
              <span style={{ color: 'var(--faint)', fontSize: 13 }}>
                {tab === 'saved' ? `${saved.length} saved` : `${results.length} match${results.length === 1 ? '' : 'es'} · sorted by match score`}
              </span>
              {tab === 'find' && (
                <button type="button" className="btn ghost small" onClick={() => navigate('/chatbot', { state: { fromFlow: true, prefillMessage: `I have ${results.length} job matches. My top match is "${results[0]?.title}" at ${results[0]?.matchScore}% match score. Why is my score this high/low and how can I improve it?` } })}>Ask the career chatbot</button>
              )}
            </div>
            <div className="job-grid">
              {shown.map((job) => {
                const open = expandedId === job.id;
                const isSaved = savedIds.has(job.id);
                return (
                  <div className="job-card" key={job.id}>
                    <div className="job-top">
                      <span className="job-logo" aria-hidden="true">{initials(job.company || job.title)}</span>
                      <div style={{ minWidth: 0 }}>
                        <h3>{job.title}</h3>
                        <p className="co">{job.company}</p>
                      </div>
                      <div className="match"><b>{job.matchScore}%</b><span>match</span></div>
                    </div>
                    <div className="job-meta">
                      {job.location && <span>{job.location}</span>}
                      {job.salary && <span>{job.salary}</span>}
                    </div>
                    <div className="chips">
                      {job.skills.map((sk) => (
                        <span key={`${job.id}-${sk}`} className={`chip${job.matchedSkills?.includes(sk) ? ' ok' : ''}`}>{sk}</span>
                      ))}
                    </div>
                    <p className="hint">{job.explanation}</p>
                    {open && (
                      <div style={{ background: 'var(--cream)', border: '1px solid var(--line)', borderRadius: 11, padding: 14 }}>
                        <b style={{ fontSize: 13.5 }}>Job description</b>
                        <p className="hint" style={{ margin: '4px 0 12px' }}>{job.description}</p>
                        <b style={{ fontSize: 13.5 }}>Requirements</b>
                        <ul style={{ margin: '6px 0 0', paddingLeft: 18, color: 'var(--muted)', fontSize: 13.5, lineHeight: 1.6 }}>
                          {job.requirements.map((req) => <li key={`${job.id}-${req}`}>{req}</li>)}
                        </ul>
                      </div>
                    )}
                    <div className="job-foot">
                      <button className="btn ghost small" type="button" onClick={() => toggleExpand(job.id)} aria-expanded={open}>{open ? 'View less' : 'View details'}</button>
                      <button className="btn ghost small save-btn" type="button" aria-pressed={isSaved} onClick={() => toggleSave(job)}>{isSaved ? 'Saved ✓' : 'Save'}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};

export default Jobs;
