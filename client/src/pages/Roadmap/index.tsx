import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  generateRoadmap,
  getRoadmaps,
  updateTaskProgress,
  deleteRoadmap,
  type Roadmap as RoadmapType,
} from '../../services/roadmapService';
import { resumeService } from '../../services/resumeService';
import { interviewService } from '../../services/interviewService';
import { successToast, errorToast } from '../../utils/toast';
import { isQuotaError } from '../../utils/helpers';
import AppShell from '../../components/Light/AppShell';
import { Confirm, Empty, Spinner } from '../../components/Light/ui';
import { ICONS } from '../../components/Light/icons';
import { ErrorState, StillLoading } from '../../components/Light/PageState';

const Roadmap: React.FC = () => {
  const [roadmaps, setRoadmaps] = useState<RoadmapType[]>([]);
  const [currentRoadmap, setCurrentRoadmap] = useState<RoadmapType | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingMessage, setGeneratingMessage] = useState('Building Your Career Path...');
  const [expandedSteps, setExpandedSteps] = useState<number[]>([]);
  const [loadingContext, setLoadingContext] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [deleteRoadmapId, setDeleteRoadmapId] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Setup Form State
  const [targetRole, setTargetRole] = useState('');
  const [skillLevel, setSkillLevel] = useState('Beginner');
  const [timeframe, setTimeframe] = useState('3 Months');

  const levels = ['Beginner', 'Intermediate', 'Advanced'];
  const times = ['1 Month', '3 Months', '6 Months', '1 Year'];

  useEffect(() => {
    fetchRoadmaps();
    // Only auto-fill context if we're coming from the AI flow
    if (location.state && (location.state as any).fromFlow) {
      fetchUserContext();
    }
  }, [location.state]);

  const fetchUserContext = async () => {
    try {
      setLoadingContext(true);
      // 1. Try to get latest resume
      const resRes = await resumeService.getAll();
      const resumes = resRes.data.resumes;
      
      if (resumes && resumes.length > 0) {
        const latest = resumes[0];
        if (latest.jobMatches && latest.jobMatches.length > 0) {
          setTargetRole(latest.jobMatches[0].jobTitle);
        } else if (latest.aiAnalysis?.skills && latest.aiAnalysis.skills.length > 0) {
          // If no job match, use skills to infer
          setTargetRole(latest.aiAnalysis.skills.slice(0, 2).join(' & ') + ' Specialist');
        }
      }

      // 2. Override with latest interview if available (more specific)
      const intRes = await interviewService.getInterviews();
      if (intRes.success && intRes.interviews.length > 0) {
        setTargetRole(intRes.interviews[0].role);
      }
    } catch (err) {
      if (import.meta.env.DEV) console.log('Failed to fetch user context for roadmap', err);
    } finally {
      setLoadingContext(false);
    }
  };

  const fetchRoadmaps = async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const data = await getRoadmaps();
      setRoadmaps(data.roadmaps || []);
      if (data.roadmaps?.length > 0) {
        setCurrentRoadmap(data.roadmaps[0]);
      }
    } catch (err) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!targetRole) {
      errorToast('Please enter a target role');
      return;
    }

    let interval: ReturnType<typeof setInterval> | undefined;
    try {
      setIsGenerating(true);
      const messages = [
        'Analyzing requirements...',
        'Mapping career milestones...',
        'Curating best resources...',
        'Tailoring skill paths...',
        'Almost there...'
      ];
      let msgIdx = 0;
      interval = setInterval(() => {
        setGeneratingMessage(messages[msgIdx]);
        msgIdx = (msgIdx + 1) % messages.length;
      }, 2500);

      const data = await generateRoadmap({ targetRole, timeframe, skillLevel });
      successToast('Roadmap generated ✅');
      setRoadmaps([data.roadmap, ...roadmaps]);
      setCurrentRoadmap(data.roadmap);
      setExpandedSteps([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      if (!isQuotaError(err)) errorToast(err.response?.data?.message || 'Failed to generate roadmap. Please try again.');
    } finally {
      if (interval) clearInterval(interval);
      setIsGenerating(false);
      setGeneratingMessage('Building Your Career Path...');
    }
  };

  const handleToggleTask = async (roadmapId: string, stepIndex: number, taskIndex: number, completed: boolean) => {
    try {
      const data = await updateTaskProgress(roadmapId, stepIndex, taskIndex, !completed);
      
      // Update local state
      const updatedRoadmap = data.roadmap;
      setRoadmaps(roadmaps.map(r => r._id === roadmapId ? updatedRoadmap : r));
      if (currentRoadmap?._id === roadmapId) {
        setCurrentRoadmap(updatedRoadmap);
      }
      
      successToast(!completed ? 'Task completed ✅' : 'Task updated');
    } catch (err) {
      errorToast('Failed to update progress');
    }
  };

  const handleDeleteRoadmapClick = (id: string) => {
    setDeleteRoadmapId(id);
  };

  const confirmDeleteRoadmap = async () => {
    if (!deleteRoadmapId) return;
    try {
      await deleteRoadmap(deleteRoadmapId);
      successToast('Roadmap deleted');
      const updatedList = roadmaps.filter(r => r._id !== deleteRoadmapId);
      setRoadmaps(updatedList);
      if (currentRoadmap?._id === deleteRoadmapId) {
        setCurrentRoadmap(updatedList.length > 0 ? updatedList[0] : null);
      }
    } catch (err) {
      errorToast('Failed to delete roadmap');
    } finally {
      setDeleteRoadmapId(null);
    }
  };

  const toggleStepExpansion = (index: number) => {
    if (expandedSteps.includes(index)) {
      setExpandedSteps(expandedSteps.filter(i => i !== index));
    } else {
      setExpandedSteps([...expandedSteps, index]);
    }
  };

  const steps = currentRoadmap?.steps || [];
  const firstOpen = steps.findIndex((s) => !s.completed);
  const doneTasks = steps.reduce((n, s) => n + (s.tasks?.filter((t) => t.completed).length || 0), 0);
  const allTasks = steps.reduce((n, s) => n + (s.tasks?.length || 0), 0);
  const formVisible = showForm || (!loading && roadmaps.length === 0);

  return (
    <AppShell>
      <div className="main-head">
        <div>
          <h2>Career Roadmap</h2>
          <p>{currentRoadmap ? `Your plan for becoming a ${currentRoadmap.targetRole}. Tick tasks off as you go.` : 'A phased plan from where you are to the role you want.'}</p>
        </div>
        <div className="spacer" />
        {currentRoadmap && (
          <button className="btn ghost" type="button" onClick={() => navigate('/interview', { state: { fromFlow: true } })}>Practice interview</button>
        )}
        {roadmaps.length > 0 && (
          <button className="btn" type="button" onClick={() => setShowForm((v) => !v)}>{showForm ? 'Close' : '+ New roadmap'}</button>
        )}
      </div>

      {formVisible && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h3>What role are you aiming for?</h3>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="rm-role">Target role {loadingContext && <span className="opt">(loading from your resume…)</span>}</label>
            <input id="rm-role" className="input" type="text" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. Senior Frontend Developer, AI Engineer" disabled={isGenerating} />
          </div>
          <div className="grid2">
            <div>
              <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 9px' }}>Your level</p>
              <div className="seg" role="group" aria-label="Skill level">
                {levels.map((l) => <button key={l} type="button" aria-pressed={skillLevel === l} onClick={() => setSkillLevel(l)}>{l}</button>)}
              </div>
            </div>
            <div>
              <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 9px' }}>Timeframe</p>
              <div className="seg" role="group" aria-label="Timeframe">
                {times.map((t) => <button key={t} type="button" aria-pressed={timeframe === t} onClick={() => setTimeframe(t)}>{t}</button>)}
              </div>
            </div>
          </div>
          <button className="btn" type="button" style={{ marginTop: 18 }} onClick={handleGenerate} disabled={isGenerating || !targetRole.trim()}>
            {isGenerating && <Spinner />}{isGenerating ? generatingMessage : 'Generate roadmap'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="card" aria-busy="true"><div className="skel short" /><div className="skel" /><div className="skel mid" /><StillLoading /></div>
      ) : loadError ? (
        <ErrorState title="Couldn't load your roadmaps" text="Your roadmaps are safe. We just couldn't reach the server." onRetry={fetchRoadmaps} />
      ) : !currentRoadmap ? (
        <Empty icon={ICONS.roadmap} title="No roadmaps yet" text={formVisible ? "Enter the role you want above and press Generate. We'll build your first phased plan with tasks you can tick off." : "Press New roadmap and tell us the role you want. We'll build your first phased plan."} />
      ) : (
        <>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0 }}>{currentRoadmap.targetRole} roadmap</h3>
                <p className="hint">{currentRoadmap.skillLevel} · {currentRoadmap.timeframe}</p>
              </div>
              <button className="btn ghost small" type="button" onClick={() => handleDeleteRoadmapClick(currentRoadmap._id)}>Delete roadmap</button>
            </div>
            {currentRoadmap.summary && <p className="hint" style={{ marginBottom: 12 }}>{currentRoadmap.summary}</p>}
            <div className="bar-row" style={{ gridTemplateColumns: '1fr 52px' }}>
              <div className="track" style={{ height: 9 }}><div className="fill" style={{ width: `${currentRoadmap.overallProgress || 0}%` }} /></div>
              <span className="pct">{currentRoadmap.overallProgress || 0}%</span>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>{doneTasks} of {allTasks} tasks done · {steps.filter((s) => s.completed).length} of {steps.length} phases complete</p>
            {(currentRoadmap.skillGap?.missing?.length > 0 || currentRoadmap.skillGap?.have?.length > 0) && (
              <div className="grid2" style={{ marginTop: 14 }}>
                {currentRoadmap.skillGap.have.length > 0 && <div><p className="mono" style={{ color: 'var(--faint)', margin: '0 0 8px' }}>Skills you have</p><div className="chips">{currentRoadmap.skillGap.have.map((x) => <span className="chip ok" key={x}>{x}</span>)}</div></div>}
                {currentRoadmap.skillGap.missing.length > 0 && <div><p className="mono" style={{ color: 'var(--faint)', margin: '0 0 8px' }}>Skills to build</p><div className="chips">{currentRoadmap.skillGap.missing.map((x) => <span className="chip warn" key={x}>{x}</span>)}</div></div>}
              </div>
            )}
          </div>

          <div>
            {steps.map((step, sIdx) => {
              const open = expandedSteps.includes(sIdx);
              const cls = step.completed ? 'done' : sIdx === firstOpen ? 'current' : '';
              return (
                <div className={`phase ${cls}`} key={sIdx}>
                  <div className="phase-dot">{step.completed ? '✓' : sIdx + 1}</div>
                  <div className="phase-body">
                    <div className="row-between">
                      <div style={{ minWidth: 0 }}>
                        <h3>{step.title}</h3>
                        <span className="when">{step.duration}{step.difficulty ? ` · ${step.difficulty}` : ''}</span>
                      </div>
                      <button className="btn ghost small" type="button" aria-expanded={open} onClick={() => toggleStepExpansion(sIdx)}>{open ? 'Hide resources' : 'Resources'}</button>
                    </div>
                    {step.description && <p className="hint" style={{ marginTop: 8 }}>{step.description}</p>}
                    <ul className="task-list">
                      {step.tasks?.map((task, tIdx) => (
                        <li key={tIdx}>
                          <label>
                            <input type="checkbox" checked={task.completed} onChange={() => handleToggleTask(currentRoadmap._id, sIdx, tIdx, task.completed)} />
                            <span>{task.title}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    {open && (
                      <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                        <p className="mono" style={{ color: 'var(--faint)', margin: '0 0 9px' }}>Learning resources</p>
                        {step.resources?.length ? (
                          <div className="chips">
                            {step.resources.map((res, rid) => res.url ? (
                              <a key={rid} className="chip" href={res.url} target="_blank" rel="noopener noreferrer">{res.name} · {res.type} ↗</a>
                            ) : <span key={rid} className="chip">{res.name} · {res.type}</span>)}
                          </div>
                        ) : <p className="hint">No resources listed for this phase.</p>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {roadmaps.length > 0 && (
            <div className="card" style={{ marginTop: 6 }}>
              <h3>Your roadmaps</h3>
              <div className="list-rows" style={{ marginTop: 8 }}>
                {roadmaps.map((r) => (
                  <div className="list-row" key={r._id}>
                    <div className="grow"><b>{r.targetRole}</b><span className="meta">{r.skillLevel} · {r.timeframe} · {new Date(r.createdAt).toLocaleDateString()}</span></div>
                    <span className="score-pill">{r.overallProgress || 0}%</span>
                    <button className="btn ghost small" type="button" disabled={r._id === currentRoadmap._id} onClick={() => { setCurrentRoadmap(r); setExpandedSteps([]); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{r._id === currentRoadmap._id ? 'Open' : 'View'}</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Confirm open={deleteRoadmapId !== null} title="Delete this roadmap?" text="The plan and your task progress will be permanently deleted." confirmLabel="Delete" danger onConfirm={confirmDeleteRoadmap} onClose={() => setDeleteRoadmapId(null)} />
    </AppShell>
  );
};

export default Roadmap;
