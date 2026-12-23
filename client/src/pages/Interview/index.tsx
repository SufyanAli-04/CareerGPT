import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { interviewService } from '../../services/interviewService';
import type { Interview as IInterview } from '../../services/interviewService';
import { resumeService } from '../../services/resumeService';
import { isQuotaError } from '../../utils/helpers';
import AppShell from '../../components/Light/AppShell';
import { Confirm, Empty, Ring, Spinner } from '../../components/Light/ui';
import { ICONS } from '../../components/Light/icons';
import { StillLoading } from '../../components/Light/PageState';

type Step = 'setup' | 'session' | 'dashboard';

const ROLES: { name: string; blurb: string }[] = [
  { name: 'Frontend Developer', blurb: 'UI, state, performance, accessibility' },
  { name: 'Backend Developer', blurb: 'APIs, databases, scaling, security' },
  { name: 'Full Stack Developer', blurb: 'End-to-end features and trade-offs' },
  { name: 'Data Analyst', blurb: 'SQL, metrics, storytelling with data' },
  { name: 'DevOps Engineer', blurb: 'CI/CD, cloud, monitoring, reliability' },
  { name: 'Product Manager', blurb: 'Prioritisation, strategy, stakeholders' },
];

const tone = (n: number) => (n >= 80 ? 'ok' : n >= 60 ? '' : 'warn');

// --- Results view (used for a finished session and for past-session modals) ---
const DashboardView: React.FC<{
  interview: IInterview;
  onClose?: () => void;
  onStartNew?: () => void;
  navigate: (path: string, options?: any) => void;
}> = ({ interview, onClose, onStartNew, navigate }) => {
  const answeredQs = interview.questions.filter((q) => q.score !== undefined);
  const topStrengths = answeredQs.flatMap((q) => q.strengths || []).filter(Boolean);
  const areasToImprove = answeredQs.flatMap((q) => q.weaknesses || []).filter(Boolean);
  const overall = interview.overallScore || 0;

  return (
    <div className="stack">
      <div className="main-head" style={{ marginBottom: 0 }}>
        <div>
          <h2>Interview results</h2>
          <p>{interview.role} · {interview.type} · {interview.difficulty}</p>
        </div>
        <div className="spacer" />
        <button className="btn ghost" type="button" onClick={() => { onClose?.(); navigate('/roadmap', { state: { fromFlow: true } }); }}>Build a career roadmap</button>
        {onClose ? (
          <button className="btn" type="button" onClick={onClose}>Close</button>
        ) : (
          <button className="btn" type="button" onClick={onStartNew}>Start new interview</button>
        )}
      </div>

      <div className="grid2" style={{ alignItems: 'stretch' }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
          <Ring score={overall} />
          <div style={{ flex: 1, minWidth: 180 }}>
            <h3>Overall score</h3>
            <p className="hint">{overall === 0 && answeredQs.length === 0 ? 'The interview ended before any question was answered.' : `Across ${answeredQs.length} answered question${answeredQs.length === 1 ? '' : 's'}.`}</p>
          </div>
        </div>
        <div className="card">
          <h3>Summary</h3>
          <p className="mono" style={{ color: 'var(--faint)', margin: '4px 0 8px' }}>Top strengths</p>
          <ul className="fix-list">
            {topStrengths.length ? topStrengths.slice(0, 4).map((x, i) => <li key={i}><span className="n" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}>✓</span><span>{x}</span></li>) : <li><span className="hint">No strengths identified yet.</span></li>}
          </ul>
          <p className="mono" style={{ color: 'var(--faint)', margin: '16px 0 8px' }}>Areas to improve</p>
          <ul className="fix-list">
            {areasToImprove.length ? areasToImprove.slice(0, 4).map((x, i) => <li key={i}><span className="n" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>!</span><span>{x}</span></li>) : <li><span className="hint">No areas to improve identified yet.</span></li>}
          </ul>
        </div>
      </div>

      <h3 style={{ margin: '6px 0 0' }}>Question by question</h3>
      {answeredQs.length === 0 ? (
        <Empty title="No questions were answered" text="Nothing to review for this session." />
      ) : answeredQs.map((q, index) => (
        <div className="card" key={index}>
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <h3 style={{ margin: 0, flex: 1, minWidth: 220, lineHeight: 1.45 }}><span style={{ color: 'var(--teal)' }}>Q{index + 1}.</span> {q.question}</h3>
            <span className={`chip ${tone(q.score || 0)}`}>Score {q.score}/100</span>
          </div>
          <div className="grid2" style={{ marginTop: 16 }}>
            <div>
              <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 8px' }}>Your answer</p>
              <div style={{ background: 'var(--cream)', border: '1px solid var(--line)', borderRadius: 11, padding: 14, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', color: 'var(--muted)' }}>
                {q.userAnswer || <span style={{ color: 'var(--faint)' }}>No answer provided.</span>}
              </div>
            </div>
            <div>
              <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 8px' }}>Suggestions</p>
              {q.suggestions && q.suggestions.length > 0 ? (
                <ul className="fix-list">{q.suggestions.map((x, i) => <li key={i}><span className="n">{i + 1}</span><span>{x}</span></li>)}</ul>
              ) : <p className="hint">No specific suggestions provided.</p>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const InterviewPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('setup');
  const [interview, setInterview] = useState<IInterview | null>(null);
  const [deleteInterviewId, setDeleteInterviewId] = useState<string | null>(null);
  
  // Setup State
  const [role, setRole] = useState('');
  const [type, setType] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Medium');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingContext, setLoadingContext] = useState(true);

  // Session State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Voice & Audio State
  const [isSpeakingQuestion, setIsSpeakingQuestion] = useState(false);
  const [isRecordingAnswer, setIsRecordingAnswer] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsRecordingAnswer(true);
      };

      rec.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + ' ';
          }
        }
        if (finalTranscript) {
          setUserAnswer(prev => {
            const trimmed = prev.trim();
            return trimmed ? `${trimmed} ${finalTranscript.trim()}` : finalTranscript.trim();
          });
        }
      };

      rec.onerror = (e: any) => {
        console.error('Speech recognition error', e);
        setIsRecordingAnswer(false);
      };

      rec.onend = () => {
        setIsRecordingAnswer(false);
      };

      setRecognition(rec);
    }

    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recognition) {
        recognition.stop();
      }
    };
  }, [recognition]);

  // Cancel speak when changing question index or stepping out of session
  useEffect(() => {
    window.speechSynthesis.cancel();
    setIsSpeakingQuestion(false);
    if (recognition) {
      recognition.stop();
    }
  }, [currentIndex, step]);

  const handleSpeakQuestion = (text: string) => {
    if (isSpeakingQuestion) {
      window.speechSynthesis.cancel();
      setIsSpeakingQuestion(false);
    } else {
      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/[*#_\-`]/g, '')
        .trim();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => {
        setIsSpeakingQuestion(false);
      };
      utterance.onerror = () => {
        setIsSpeakingQuestion(false);
      };
      window.speechSynthesis.speak(utterance);
      setIsSpeakingQuestion(true);
    }
  };

  const handleToggleRecord = () => {
    if (!recognition) {
      toast.error('Speech recognition is not supported in this browser.');
      return;
    }
    if (isRecordingAnswer) {
      recognition.stop();
    } else {
      try {
        recognition.start();
      } catch (err) {
        console.error('Failed to start recognition', err);
      }
    }
  };

  // History State
  const [pastInterviews, setPastInterviews] = useState<IInterview[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedHistoryInterview, setSelectedHistoryInterview] = useState<IInterview | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);


  useEffect(() => {
    // Only auto-fill if navigating directly from the flow
    if (location.state && (location.state as any).fromFlow) {
      const fetchContext = async () => {
        try {
          const res = await resumeService.getAll();
          const resumes = res.data.resumes;
          if (resumes && resumes.length > 0) {
            const latest = resumes[0];
            if (latest.jobMatches && latest.jobMatches.length > 0) {
              setRole(latest.jobMatches[0].jobTitle);
            } else if (latest.aiAnalysis && latest.aiAnalysis.skills.length > 0) {
              setRole(latest.aiAnalysis.skills.slice(0, 3).join(', ') + ' Developer');
            }
          }
        } catch (err) {
          if (import.meta.env.DEV) console.log('Failed to fetch resume context', err);
        } finally {
          setLoadingContext(false);
        }
      };
      fetchContext();
    } else {
      setLoadingContext(false);
    }
  }, [location.state]);

  useEffect(() => {
    const fetchHistory = async () => {
      setIsLoadingHistory(true);
      setHistoryError(false);
      try {
        const res = await interviewService.getInterviews();
        if (res.success) {
          setPastInterviews(res.interviews);
        }
      } catch (err) {
        console.error('Failed to fetch interview history', err);
        setHistoryError(true);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    if (step === 'setup') {
      fetchHistory();
    }
  }, [step, historyTick]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role.trim()) {
      toast.error('Please enter a target role.');
      return;
    }
    
    setIsGenerating(true);
    toast.info('Generating AI interview questions...', { autoClose: 2000 });
    try {
      const res = await interviewService.generateQuestions({ role, type, difficulty });
      if (res.success) {
        setInterview(res.interview);
        setStep('session');
        setCurrentIndex(0);
        setUserAnswer('');
        toast.success('Interview started ✅');
      }
    } catch (err) {
      if (!isQuotaError(err)) toast.error('Failed to generate interview questions.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!userAnswer.trim()) {
      toast.error('Please provide an answer before submitting.');
      return;
    }
    if (!interview) return;

    setIsEvaluating(true);
    try {
      const res = await interviewService.evaluateAnswer(interview._id, currentIndex, userAnswer);
      if (res.success) {
        setInterview(res.interview);
        toast.success('Answer submitted ✅');
        setUserAnswer('');
        
        if (currentIndex < interview.questions.length - 1) {
          setCurrentIndex(curr => curr + 1);
        } else {
          handleEndInterview(res.interview._id);
        }
      }
    } catch (err) {
      toast.error('Failed to evaluate answer.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleEndInterview = async (id: string = interview?._id!) => {
    try {
      const res = await interviewService.endInterview(id);
      if (res.success) {
        setInterview(res.interview);
        setStep('dashboard');
        toast.success('Interview completed ✅');
      }
    } catch (err) {
      toast.error('Failed to finalize interview.');
    }
  };

  const handleDeleteInterviewClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleteInterviewId(id);
  };

  const confirmDeleteInterview = async () => {
    if (!deleteInterviewId) return;
    try {
      const res = await interviewService.deleteInterview(deleteInterviewId);
      if (res.success) {
        setPastInterviews(prev => prev.filter(i => i._id !== deleteInterviewId));
        toast.success('Interview deleted');
      }
    } catch (err) {
      toast.error('Failed to delete interview');
    } finally {
      setDeleteInterviewId(null);
    }
  };

  const fromFlow = (location.state as any)?.fromFlow;
  const summary = `${role.trim() || 'Pick a role'} · ${type} · ${difficulty}`;

  // --- Render Setup ---
  if (step === 'setup') {
    return (
      <AppShell>
        <div className="main-head">
          <div>
            <h2>Interview Prep</h2>
            <p>Pick a role. Face an AI interviewer. Get feedback on every answer, not just a score at the end.</p>
          </div>
          <div className="spacer" />
          {fromFlow && <button className="btn ghost" type="button" onClick={() => navigate('/chatbot', { state: { fromFlow: true } })}>Back to chatbot</button>}
        </div>

        <form onSubmit={handleStart}>
          <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 12px' }}>1 · Choose your role</p>
          <div className="role-grid">
            {ROLES.map((r) => (
              <button key={r.name} type="button" className="role-card" aria-pressed={role.trim().toLowerCase() === r.name.toLowerCase()} onClick={() => setRole(r.name)}>
                <span className="glyph">{ICONS.interview}</span>
                <b>{r.name}</b>
                <span>{r.blurb}</span>
              </button>
            ))}
          </div>
          <div className="field" style={{ marginTop: 14, maxWidth: 520 }}>
            <label htmlFor="iv-role">Or type any role {loadingContext && <span className="opt">(loading your resume…)</span>}</label>
            <input id="iv-role" className="input" type="text" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Machine Learning Engineer" disabled={loadingContext} />
            <p className="hint" style={{ marginTop: 6 }}>Filled in from your latest resume when you arrive from Job Matcher or Chatbot.</p>
          </div>

          <div className="card" style={{ marginTop: 6 }}>
            <div className="row-between" style={{ alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
                <div>
                  <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 9px' }}>2 · Interview type</p>
                  <div className="seg" role="group" aria-label="Interview type">
                    {['Technical', 'Behavioral', 'HR'].map((t) => <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}>{t}</button>)}
                  </div>
                </div>
                <div>
                  <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 9px' }}>3 · Difficulty</p>
                  <div className="seg" role="group" aria-label="Difficulty">
                    {['Easy', 'Medium', 'Hard'].map((d) => <button key={d} type="button" aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>{d}</button>)}
                  </div>
                </div>
              </div>
              <button className="btn" type="submit" disabled={isGenerating || loadingContext}>{isGenerating && <Spinner />}{isGenerating ? 'Preparing questions…' : 'Start interview'}</button>
            </div>
            <p className="hint" style={{ marginTop: 14 }}>{summary}</p>
          </div>
        </form>

        <div className="card" style={{ marginTop: 18 }}>
          <h3>Past sessions</h3>
          {isLoadingHistory ? (
            <div style={{ marginTop: 12 }} aria-busy="true"><div className="skel short" /><div className="skel" /><div className="skel mid" /><StillLoading /></div>
          ) : historyError ? (
            <div style={{ marginTop: 12 }}>
              <p className="hint">Couldn't load your past sessions.</p>
              <button className="btn ghost small" type="button" style={{ marginTop: 8 }} onClick={() => setHistoryTick((n) => n + 1)}>Retry</button>
            </div>
          ) : pastInterviews.length === 0 ? (
            <Empty icon={ICONS.interview} title="No interview sessions yet" text="Your first practice session takes about 15 minutes. Pick a role above and start. Nobody sees your answers but you." />
          ) : (
            <div className="list-rows" style={{ marginTop: 8 }}>
              {pastInterviews.map((it) => (
                <div className="list-row" key={it._id}>
                  <div className="grow">
                    <b>{it.role} · {it.difficulty}</b>
                    <span className="meta">{it.type} · {new Date(it.createdAt).toLocaleDateString()}</span>
                  </div>
                  {it.overallScore !== undefined ? <span className="score-pill">{it.overallScore}%</span> : <span className="chip warn">Incomplete</span>}
                  <button className="btn ghost small" type="button" onClick={() => { setSelectedHistoryInterview(it); setIsModalOpen(true); }}>View</button>
                  <button className="btn ghost small" type="button" aria-label={`Delete ${it.role} interview`} onClick={(e) => handleDeleteInterviewClick(e, it._id)}>Delete</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {isModalOpen && selectedHistoryInterview && (
          <div className="modal-back show" role="dialog" aria-modal="true" aria-label="Past interview results" onClick={() => setIsModalOpen(false)}>
            <div className="modal" style={{ maxWidth: 980, width: '100%', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
              <DashboardView interview={selectedHistoryInterview} onClose={() => setIsModalOpen(false)} navigate={navigate} />
            </div>
          </div>
        )}
        <Confirm open={deleteInterviewId !== null} title="Delete this interview?" text="This permanently deletes the session and its feedback. It cannot be undone." confirmLabel="Delete" danger onConfirm={confirmDeleteInterview} onClose={() => setDeleteInterviewId(null)} />
      </AppShell>
    );
  }

  // --- Render Session ---
  if (step === 'session' && interview) {
    const currentQ = interview.questions[currentIndex];
    const live = isSpeakingQuestion || isRecordingAnswer;
    return (
      <AppShell>
        <div className="main-head">
          <div><h2>Interview in progress</h2><p>{interview.role} · {interview.type} · {interview.difficulty}</p></div>
          <div className="spacer" />
          <button className="btn ghost" type="button" onClick={() => handleEndInterview()}>End &amp; view results</button>
        </div>
        <div className="grid2" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)', alignItems: 'start' }}>
          <div className="stack">
            <div className="question-card">
              <span className="mono">Question {currentIndex + 1} of {interview.questions.length}</span>
              <h3>{currentQ.question}</h3>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                <button className="btn ghost small" type="button" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,.35)' }} onClick={() => handleSpeakQuestion(currentQ.question)}>{isSpeakingQuestion ? 'Stop reading' : 'Read question aloud'}</button>
              </div>
              {live && <div className="wave" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.12}s` }} />)}</div>}
            </div>
            <div className="card">
              <div className="field" style={{ marginBottom: 14 }}>
                <label htmlFor="iv-answer">Your answer</label>
                <textarea id="iv-answer" className="input" rows={7} value={userAnswer} onChange={(e) => setUserAnswer(e.target.value)} placeholder="Type your answer, or use the microphone to record it…" style={{ resize: 'vertical' }} />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn ghost" onClick={handleToggleRecord} aria-pressed={isRecordingAnswer}>{isRecordingAnswer ? 'Listening… stop' : 'Record answer'}</button>
                <button type="button" className="btn" style={{ flex: 1, minWidth: 160 }} onClick={handleSubmitAnswer} disabled={isEvaluating || !userAnswer.trim()}>{isEvaluating && <Spinner />}{isEvaluating ? 'Scoring…' : currentIndex < interview.questions.length - 1 ? 'Submit & next' : 'Submit & finish'}</button>
              </div>
            </div>
          </div>
          <div className="card">
            <h3>Questions</h3>
            <div className="list-rows" style={{ marginTop: 6 }}>
              {interview.questions.map((q, i) => (
                <div key={i} className="list-row" style={{ opacity: i === currentIndex ? 1 : .6, alignItems: 'flex-start' }}>
                  <span className="n" style={{ width: 24, height: 24, borderRadius: '50%', background: q.score !== undefined ? 'var(--green-soft)' : i === currentIndex ? 'var(--teal)' : 'var(--cream2)', color: q.score !== undefined ? 'var(--green)' : i === currentIndex ? '#fff' : 'var(--muted)', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, flex: 'none' }}>{q.score !== undefined ? '✓' : i + 1}</span>
                  <div className="grow" style={{ fontSize: 13.5, lineHeight: 1.45 }}>{q.question}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // --- Render Dashboard ---
  if (step === 'dashboard' && interview) {
    return <AppShell><DashboardView interview={interview} onStartNew={() => setStep('setup')} navigate={navigate} /></AppShell>;
  }
  return null;
};

export default InterviewPage;
