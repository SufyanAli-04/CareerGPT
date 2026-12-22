import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import AppShell from '../../components/Light/AppShell';
import { BarRow, Confirm, Empty, Ring, Spinner } from '../../components/Light/ui';
import { ICONS } from '../../components/Light/icons';
import { StillLoading } from '../../components/Light/PageState';
import { jobsService } from '../../services/jobsService';
import { resumeService } from '../../services/resumeService';
import { formatDate, isQuotaError } from '../../utils/helpers';

interface Suggestion { priority: 'High' | 'Medium' | 'Low'; title: string; detail: string }
interface AnalysisResult {
  overallScore: number; keywordMatch: number; formatting: number; contentQuality: number;
  skills: string[]; strengths: string[]; weaknesses: string[]; suggestions: Suggestion[];
}
interface PastResume { _id: string; fileName: string; createdAt: string; rawText?: string; aiAnalysis?: AnalysisResult }

const SS = {
  result: 'careergpt_resume_result', label: 'careergpt_resume_file_label', raw: 'careergpt_resume_raw_text',
  id: 'careergpt_resume_id', skills: 'careergpt_resume_skills_input',
};
const VALID_TYPES = [
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const MAX_BYTES = 1024 * 1024; // matches the server's upload limit

const verdict = (n: number) =>
  n >= 80 ? ['Strong resume', 'Your resume reads well to both people and ATS filters. Polish the items below.']
    : n >= 60 ? ['Good baseline', 'A solid start. The fixes below would lift this score the most.']
      : ['Needs work', 'Fix the high-priority items below first, then re-upload to see your score move.'];

const toResult = (ai: any): AnalysisResult => ({
  overallScore: ai.overallScore, keywordMatch: ai.keywordMatch, formatting: ai.formatting, contentQuality: ai.contentQuality,
  skills: ai.skills || [], strengths: ai.strengths || [], weaknesses: ai.weaknesses || [], suggestions: ai.suggestions || [],
});

const Resume: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [rawText, setRawText] = useState('');
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [skillsInput, setSkillsInput] = useState(() => sessionStorage.getItem(SS.skills) || '');
  const [showText, setShowText] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [past, setPast] = useState<PastResume[] | null>(null);
  const [pastError, setPastError] = useState(false);

  const loadPast = useCallback(async () => {
    try {
      setPastError(false);
      const res = await resumeService.getAll();
      setPast(res.data?.resumes || []);
    } catch {
      setPastError(true);
      setPast([]);
    }
  }, []);

  // Restore the report you were looking at, then load saved analyses.
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(SS.result);
      const storedLabel = sessionStorage.getItem(SS.label);
      if (stored && storedLabel) {
        setResult(JSON.parse(stored));
        setLabel(storedLabel);
        setRawText(sessionStorage.getItem(SS.raw) || '');
        setResumeId(sessionStorage.getItem(SS.id));
      }
    } catch {
      Object.values(SS).forEach((k) => sessionStorage.removeItem(k));
    }
    loadPast();
    return () => window.speechSynthesis?.cancel();
  }, [loadPast]);

  const validate = (f: File) => {
    if (!VALID_TYPES.includes(f.type)) { toast.error('Only PDF or DOC/DOCX resumes are allowed'); return false; }
    if (f.size > MAX_BYTES) { toast.error('File size must be 1 MB or less'); return false; }
    return true;
  };
  const pick = (f?: File | null) => {
    if (f && validate(f)) { setFile(f); setLabel(f.name); sessionStorage.setItem(SS.label, f.name); }
  };

  const analyze = async () => {
    if (!file) { toast.error('Please select a resume file first.'); return; }
    setLoading(true);
    setResult(null);
    setRawText('');
    const fd = new FormData();
    fd.append('resume', file);
    const extra = skillsInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (extra.length) fd.append('extraSkills', JSON.stringify(extra));
    try {
      const res = await resumeService.analyze(fd);
      const r = res.data.resume;
      const parsed = toResult(r.aiAnalysis);
      setResult(parsed);
      setRawText(r.rawText || '');
      setResumeId(r._id);
      sessionStorage.setItem(SS.result, JSON.stringify(parsed));
      sessionStorage.setItem(SS.raw, r.rawText || '');
      sessionStorage.setItem(SS.id, r._id);
      sessionStorage.setItem(SS.label, file.name);
      toast.success('Resume analyzed successfully ✅');
      loadPast();
    } catch (err: any) {
      if (isQuotaError(err)) return;
      const msg = `${err.response?.data?.message || err.message} ${err.response?.data?.error || ''}`.trim();
      toast.error(msg.includes('Invalid Resume') ? 'Invalid resume. Only resumes are supported.' : `Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const openPast = (r: PastResume) => {
    if (!r.aiAnalysis) return;
    const parsed = toResult(r.aiAnalysis);
    setFile(null);
    setLabel(r.fileName);
    setResult(parsed);
    setRawText(r.rawText || '');
    setResumeId(r._id);
    sessionStorage.setItem(SS.result, JSON.stringify(parsed));
    sessionStorage.setItem(SS.label, r.fileName);
    sessionStorage.setItem(SS.raw, r.rawText || '');
    sessionStorage.setItem(SS.id, r._id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const viewText = () => {
    if (rawText) setShowText(true);
    else if (file) window.open(URL.createObjectURL(file), '_blank');
    else toast.error('No resume content available to view.');
  };

  const findJobs = async () => {
    if (jobsLoading) return;
    setJobsLoading(true);
    try {
      const res = await jobsService.getResumeProfile();
      if (!res.data.profile) { toast.error('No resume profile found. Please analyze a resume first.'); return; }
      sessionStorage.setItem('careergpt_jobs_profile', JSON.stringify(res.data.profile));
      navigate('/jobs', { state: { autoFillProfile: res.data.profile, autoSearch: true, fromResume: true } });
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Could not load resume profile for job matching. Please try again.');
    } finally {
      setJobsLoading(false);
    }
  };

  const speak = () => {
    if (!result) return;
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    window.speechSynthesis.cancel();
    const text = `Your overall resume score is ${result.overallScore} out of 100. ` +
      result.suggestions.map((s, i) => `Recommendation ${i + 1}: ${s.priority} priority. ${s.title}: ${s.detail}`).join('. ');
    const u = new SpeechSynthesisUtterance(text.replace(/[*#_\-`]/g, '').trim());
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  const clearView = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setConfirmClear(false);
    setFile(null); setLabel(''); setResult(null); setRawText(''); setResumeId(null); setSkillsInput('');
    Object.values(SS).forEach((k) => sessionStorage.removeItem(k));
    toast.success('Report cleared from view. Your saved analyses are untouched.');
  };

  const [vTitle, vText] = result ? verdict(result.overallScore) : ['', ''];

  return (
    <AppShell>
      <div className="main-head">
        <div>
          <h2>Resume Analyzer</h2>
          <p>Upload your resume and get a score, the strengths and gaps in it, and specific fixes, not generic advice.</p>
        </div>
      </div>

      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <div className="card">
            <h3>Upload your resume</h3>
            <p className="hint" style={{ marginBottom: 16 }}>We read the text and score it for ATS readability, keywords and content.</p>
            <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            <button
              type="button"
              className={`upload-zone${dragging ? ' drag' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]); }}
            >
              <span className="glyph">{ICONS.upload}</span>
              <b>Drag your resume here, or click to browse</b>
              <p>PDF or DOCX · Max 1 MB</p>
            </button>
            {(file || label) && (
              <div className="file-row show">
                <span style={{ color: 'var(--teal-dark)', flex: 'none' }}>{ICONS.resume}</span>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <b style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{file?.name || label}</b>
                  <span style={{ display: 'block', color: 'var(--faint)', fontSize: 12.5 }}>
                    {file ? `${(file.size / 1024).toFixed(0)} KB · ready to analyze` : 'Showing a saved report'}
                  </span>
                </div>
                {file && <button className="btn ghost small" type="button" onClick={() => { setFile(null); if (!result) setLabel(''); }}>Remove</button>}
              </div>
            )}
            <div className="field" style={{ marginTop: 18 }}>
              <label htmlFor="extra-skills">Additional skills <span className="opt">(optional, comma-separated)</span></label>
              <input
                className="input" id="extra-skills" type="text" placeholder="e.g. React Native, Go, Docker" value={skillsInput}
                onChange={(e) => { setSkillsInput(e.target.value); sessionStorage.setItem(SS.skills, e.target.value); }}
              />
            </div>
            <button className="btn" type="button" style={{ width: '100%' }} onClick={analyze} disabled={loading || !file}>
              {loading && <Spinner />}{loading ? 'Analyzing…' : 'Analyze resume'}
            </button>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 4 }}>Past analyses</h3>
            {past === null ? (
              <div style={{ marginTop: 12 }} aria-busy="true"><div className="skel short" /><div className="skel" /><div className="skel mid" /><StillLoading /></div>
            ) : pastError ? (
              <div style={{ marginTop: 12 }}>
                <p className="hint">Couldn't load your past analyses. They're still saved.</p>
                <button className="btn ghost small" type="button" style={{ marginTop: 8 }} onClick={() => { setPast(null); void loadPast(); }}>Retry</button>
              </div>
            ) : past.length === 0 ? (
              <Empty title="No analyses yet" text="Upload your first resume above and your reports will be saved here so you can track your score over time." />
            ) : (
              <div className="list-rows" style={{ marginTop: 8 }}>
                {past.map((r) => (
                  <div className="list-row" key={r._id}>
                    <div className="grow">
                      <b style={{ overflowWrap: 'anywhere' }}>{r.fileName}</b>
                      <span className="meta">{formatDate(r.createdAt)}{r._id === resumeId ? ' · open now' : ''}</span>
                    </div>
                    {r.aiAnalysis ? <span className="score-pill">{r.aiAnalysis.overallScore}</span> : <span className="chip warn">Pending</span>}
                    <button className="btn ghost small" type="button" disabled={!r.aiAnalysis} onClick={() => openPast(r)}>View</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '56px 10px' }}>
              <span className="spinner on" style={{ width: 30, height: 30, borderWidth: 3, borderColor: 'var(--teal-line)', borderTopColor: 'var(--teal)' }} />
              <p style={{ margin: '14px 0 0', color: 'var(--muted)', fontWeight: 600 }}>Analyzing your resume…</p>
              <p className="hint" style={{ marginTop: 4 }}>This usually takes a few seconds.</p>
            </div>
          ) : !result ? (
            <Empty icon={ICONS.resume} title="Your report will appear here" text="Upload a resume and press Analyze. You'll get a score, what's strong, what's weak, and what to fix first." />
          ) : (
            <>
              <div className="row-between" style={{ marginBottom: 18 }}>
                <h3 style={{ margin: 0, overflowWrap: 'anywhere', flex: 1 }}>Your report{label ? ` · ${label}` : ''}</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn ghost small" type="button" onClick={viewText}>View text</button>
                  <button className="btn ghost small" type="button" onClick={() => setConfirmClear(true)}>Clear</button>
                </div>
              </div>
              <div className="result-top">
                <Ring score={result.overallScore} />
                <div style={{ flex: 1, minWidth: 200 }}>
                  <h3>{vTitle}</h3>
                  <p className="hint">{vText}</p>
                </div>
              </div>
              <div className="bars" style={{ marginTop: 22 }}>
                <BarRow name="Keyword match" value={result.keywordMatch} />
                <BarRow name="Formatting" value={result.formatting} />
                <BarRow name="Content quality" value={result.contentQuality} />
              </div>

              {result.skills.length > 0 && (
                <>
                  <p className="mono" style={{ color: 'var(--faint)', margin: '22px 0 9px' }}>Skills we found</p>
                  <div className="chips">{result.skills.map((s) => <span className="chip ok" key={s}>{s}</span>)}</div>
                </>
              )}
              {result.strengths.length > 0 && (
                <>
                  <p className="mono" style={{ color: 'var(--faint)', margin: '22px 0 9px' }}>Strengths</p>
                  <ul className="fix-list">
                    {result.strengths.map((s, i) => <li key={i}><span className="n" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>✓</span><span>{s}</span></li>)}
                  </ul>
                </>
              )}
              {result.weaknesses.length > 0 && (
                <>
                  <p className="mono" style={{ color: 'var(--faint)', margin: '22px 0 9px' }}>Areas to improve</p>
                  <div className="chips" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    {result.weaknesses.map((w, i) => <span className="chip warn" key={i} style={{ borderRadius: 11, height: 'auto', padding: '8px 12px', whiteSpace: 'normal', lineHeight: 1.45 }}>{w}</span>)}
                  </div>
                </>
              )}
              {result.suggestions.length > 0 && (
                <>
                  <div className="row-between" style={{ margin: '22px 0 11px' }}>
                    <p className="mono" style={{ color: 'var(--faint)', margin: 0 }}>Fix these first</p>
                    <button className="btn ghost small" type="button" onClick={speak}>{speaking ? 'Stop listening' : 'Listen to feedback'}</button>
                  </div>
                  <ul className="fix-list">
                    {result.suggestions.map((s, i) => (
                      <li key={i}>
                        <span className="n">{i + 1}</span>
                        <span><b>{s.title}</b> <span className={`chip ${s.priority === 'High' ? 'warn' : ''}`} style={{ minHeight: 22, padding: '1px 8px', fontSize: 11 }}>{s.priority}</span><br />{s.detail}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--line)' }} className="row-between">
                <div style={{ flex: 1, minWidth: 200 }}>
                  <b style={{ fontSize: 14.5 }}>Ready for job matching?</b>
                  <p className="hint" style={{ marginTop: 2 }}>Use this resume to fill in the Job Matcher and find relevant roles.</p>
                </div>
                <button className="btn" type="button" onClick={findJobs} disabled={jobsLoading}>{jobsLoading && <Spinner />}{jobsLoading ? 'Finding jobs…' : 'Find relevant jobs'}</button>
              </div>
            </>
          )}
        </div>
      </div>

      {showText && (
        <div className="modal-back show" role="dialog" aria-modal="true" aria-label="Extracted resume text" onClick={() => setShowText(false)}>
          <div className="modal" style={{ maxWidth: 720, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={(e) => e.stopPropagation()}>
            <h3>Extracted resume text</h3>
            <pre style={{ flex: 1, overflow: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.6, color: 'var(--muted)', background: 'var(--cream)', border: '1px solid var(--line)', borderRadius: 10, padding: 14, margin: '0 0 18px' }}>{rawText}</pre>
            <div className="actions"><button className="btn" onClick={() => setShowText(false)} autoFocus>Close</button></div>
          </div>
        </div>
      )}
      <Confirm
        open={confirmClear} title="Clear this report?" confirmLabel="Clear"
        text="This removes the report from the screen so you can upload a new one. Your saved analyses stay in your account."
        onConfirm={clearView} onClose={() => setConfirmClear(false)}
      />
    </AppShell>
  );
};

export default Resume;
