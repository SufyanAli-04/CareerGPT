import React, { useState, useEffect } from 'react';
import { notesService } from '../../services/notesService';
import { getRoadmaps } from '../../services/roadmapService';
import { resumeService } from '../../services/resumeService';
import { successToast, errorToast } from '../../utils/toast';
import { isQuotaError } from '../../utils/helpers';
import AppShell from '../../components/Light/AppShell';
import { Confirm, Empty, Spinner } from '../../components/Light/ui';
import { ICONS } from '../../components/Light/icons';
import { ErrorState, StillLoading } from '../../components/Light/PageState';

interface Note {
  _id: string;
  title: string;
  content: string;
  summary?: string;
  aiSummary?: string;
  tags: string[];
  category: string;
  createdAt: string;
  updatedAt: string;
}

interface Suggestion {
  title: string;
  category: string;
  content: string;
}

const Notes: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  
  // Page view & editor states
  const [viewMode, setViewMode] = useState<'list' | 'create' | 'edit'>('list');
  const [isSaving, setIsSaving] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  
  // UX states
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [selectedReadNote, setSelectedReadNote] = useState<Note | null>(null);
  const [isReadModalOpen, setIsReadModalOpen] = useState(false);

  useEffect(() => {
    fetchNotes();
    fetchEcosystemSuggestions();
    
    // Cleanup speech on unmount
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const res = await notesService.getAll();
      if (res.data?.success) {
        setNotes(res.data.notes || []);
      }
    } catch (err) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const fetchEcosystemSuggestions = async () => {
    try {
      setLoadingSuggestions(true);
      const list: Suggestion[] = [];

      // 1. Fetch roadmaps
      try {
        const roadRes = await getRoadmaps();
        if (roadRes.roadmaps && roadRes.roadmaps.length > 0) {
          const latest = roadRes.roadmaps[0];
          latest.steps.slice(0, 2).forEach((step: any) => {
            list.push({
              title: `Study: ${step.title}`,
              category: 'Roadmap Notes',
              content: `- Key Goal: Master ${step.title}\n- Core Tasks:\n${step.tasks.map((t: any) => `  * [ ] ${t.title}`).join('\n')}\n- Resources to check: ${step.resources.map((r: any) => r.name).join(', ')}`,
            });
          });
        }
      } catch (e) {
        if (import.meta.env.DEV) console.log('Skipping roadmap suggestions');
      }

      // 2. Fetch resumes for weaknesses
      try {
        const resRes = await resumeService.getAll();
        const resumes = resRes.data.resumes;
        if (resumes && resumes.length > 0) {
          const latest = resumes[0];
          if (latest.aiAnalysis?.weaknesses && latest.aiAnalysis.weaknesses.length > 0) {
            latest.aiAnalysis.weaknesses.slice(0, 2).forEach((weakness: string) => {
              list.push({
                title: `Skill Gap Study: ${weakness}`,
                category: 'Resume Weakness',
                content: `- Focus Area: Overcoming skill deficiency in ${weakness}\n- Objective: Implement standard projects and learn core patterns.\n- Roadmap:\n  1. Learn foundations of ${weakness}.\n  2. Build a mini demo application.\n  3. Review common interview questions.`,
              });
            });
          }
        }
      } catch (e) {
        if (import.meta.env.DEV) console.log('Skipping resume suggestions');
      }

      // Fallback/standard tech suggestions
      if (list.length === 0) {
        list.push({
          title: 'React Hooks Best Practices',
          category: 'Frontend',
          content: '1. Only call Hooks at the top level.\n2. Only call Hooks from React functions.\n3. Use useMemo and useCallback to optimize rendering.\n4. Always declare dependencies in useEffect correctly.',
        });
        list.push({
          title: 'System Design: Caching Patterns',
          category: 'System Design',
          content: '- Cache-Aside: Application queries database if cache misses, then writes to cache.\n- Write-Through: Data is written to cache and database synchronously.\n- Write-Behind: Data is written to cache first, database updated asynchronously.',
        });
      }

      setSuggestions(list);
    } catch (err) {
      if (import.meta.env.DEV) console.log('Error loading suggestions', err);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleOpenNewNote = () => {
    setIsEditMode(false);
    setEditId(null);
    setTitle('');
    setContent('');
    setViewMode('create');
  };

  const handleOpenEditNote = (note: Note) => {
    setIsEditMode(true);
    setEditId(note._id);
    setTitle(note.title);
    setContent(note.content);
    setViewMode('edit');
  };

  const handleApplySuggestion = (sug: Suggestion) => {
    setTitle(sug.title);
    setContent(sug.content);
    successToast('Suggestion loaded 💡');
  };

  const handleSaveNote = async () => {
    if (!title.trim() || !content.trim()) {
      errorToast('Title and content are required');
      return;
    }

    try {
      setIsSaving(true);
      if (isEditMode && editId) {
        const res = await notesService.update(editId, { title, content });
        if (res.data?.success) {
          successToast('Note saved ✅');
          setViewMode('list');
          fetchNotes();
        }
      } else {
        const res = await notesService.create({ title, content });
        if (res.data?.success) {
          successToast('Note saved ✅');
          setViewMode('list');
          fetchNotes();
        }
      }
    } catch (err: any) {
      if (!isQuotaError(err)) errorToast(err.response?.data?.message || 'Failed to save note');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteNoteClick = (id: string) => {
    setDeleteNoteId(id);
  };

  const confirmDeleteNote = async () => {
    if (!deleteNoteId) return;
    try {
      const res = await notesService.delete(deleteNoteId);
      if (res.data?.success) {
        successToast('Note deleted ✅');
        setNotes(notes.filter(n => n._id !== deleteNoteId));
        if (activeSpeakingId === deleteNoteId) {
          window.speechSynthesis.cancel();
          setActiveSpeakingId(null);
        }
      }
    } catch (err) {
      errorToast('Failed to delete note');
    } finally {
      setDeleteNoteId(null);
    }
  };

  const handleSpeak = (noteId: string, text: string) => {
    if (activeSpeakingId === noteId) {
      window.speechSynthesis.cancel();
      setActiveSpeakingId(null);
    } else {
      window.speechSynthesis.cancel();
      const cleanText = text
        .replace(/[*#_\-`]/g, '') // remove markdown indicators
        .trim();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => {
        setActiveSpeakingId(null);
      };
      utterance.onerror = () => {
        setActiveSpeakingId(null);
      };
      window.speechSynthesis.speak(utterance);
      setActiveSpeakingId(noteId);
    }
  };

  const handleOpenReadModal = (note: Note) => {
    setSelectedReadNote(note);
    setIsReadModalOpen(true);
  };

  const handleCloseReadModal = () => {
    setSelectedReadNote(null);
    setIsReadModalOpen(false);
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    const weeks = Math.floor(days / 7);
    if (weeks === 1) return '1 week ago';
    if (weeks < 4) return `${weeks} weeks ago`;
    return date.toLocaleDateString();
  };

  // Extract all categories dynamically
  const categories = ['All', ...Array.from(new Set(notes.map(n => n.category).filter(Boolean)))];

  // Filter notes
  const filteredNotes = notes.filter(note => {
    const matchesSearch =
      note.title.toLowerCase().includes(search.toLowerCase()) ||
      note.content.toLowerCase().includes(search.toLowerCase()) ||
      note.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
      
    const matchesCategory = selectedCategory === 'All' || note.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  const excerpt = (n: Note) => (n.summary || n.aiSummary || n.content).slice(0, 170);

  return (
    <AppShell>
      {viewMode !== 'list' ? (
        <>
          <div className="main-head">
            <div>
              <h2>{viewMode === 'edit' ? 'Edit note' : 'New note'}</h2>
              <p>{viewMode === 'edit' ? 'Update your note. It is re-analyzed when you save.' : 'Write a study or career note. We tag and summarise it for you.'}</p>
            </div>
            <div className="spacer" />
            <button className="btn ghost" type="button" onClick={() => setViewMode('list')}>Back to notes</button>
          </div>
          <div className="grid2" style={{ gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)', alignItems: 'start' }}>
            <div className="card">
              <div className="field">
                <label htmlFor="note-title">Title</label>
                <input id="note-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. React hooks guidelines, Docker basics" />
              </div>
              <div className="field">
                <label htmlFor="note-body">Content</label>
                <textarea id="note-body" className="input" rows={14} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write your study notes or career goals here…" style={{ resize: 'vertical', minHeight: 260 }} />
              </div>
              <p className="hint" style={{ marginBottom: 16 }}>The Learning Hub accepts technology and career notes only. Saving checks relevance, then adds a summary and tags.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn" type="button" onClick={handleSaveNote} disabled={isSaving}>{isSaving && <Spinner />}{isSaving ? 'Analyzing and saving…' : 'Save note'}</button>
                <button className="btn ghost" type="button" onClick={() => setViewMode('list')}>Cancel</button>
              </div>
            </div>
            <div className="card">
              <h3>Start from a suggestion</h3>
              <p className="hint" style={{ marginBottom: 8 }}>Built from your roadmap and resume when you have them.</p>
              {loadingSuggestions ? (
                <div><div className="skel short" /><div className="skel" /></div>
              ) : (
                <div className="list-rows">
                  {suggestions.map((sug, i) => (
                    <div className="list-row" key={i}>
                      <div className="grow"><b>{sug.title}</b><span className="meta">{sug.category}</span></div>
                      <button className="btn ghost small" type="button" onClick={() => handleApplySuggestion(sug)}>Use</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="main-head">
            <div><h2>Learning Hub</h2><p>Your notes, saved answers, and study material.</p></div>
            <div className="spacer" />
            <button className="btn" type="button" onClick={handleOpenNewNote}>+ New note</button>
          </div>

          <div className="toolbar" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}>
            <input className="input" type="search" style={{ maxWidth: 360, flex: 1, minWidth: 200 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes…" aria-label="Search notes" />
            <div className="chips">
              {categories.map((cat) => (
                <button key={cat} type="button" className={`chip${selectedCategory === cat ? ' ok' : ''}`} aria-pressed={selectedCategory === cat} onClick={() => setSelectedCategory(cat)}>{cat}</button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="note-grid">{[0, 1, 2].map((i) => <div className="note-card" key={i}><div className="skel short" /><div className="skel" /><div className="skel mid" /></div>)}<StillLoading /></div>
          ) : loadError ? (
            <ErrorState title="Couldn't load your notes" text="Your notes are safe. We just couldn't reach the server." onRetry={fetchNotes} />
          ) : filteredNotes.length === 0 ? (
            <Empty icon={ICONS.notes} title={search || selectedCategory !== 'All' ? 'No notes match' : 'No notes yet'}
              text={search || selectedCategory !== 'All' ? 'Try a different search or category.' : 'Save notes from your roadmap and interview prep, or write your own. We summarise and tag them for you.'}>
              {!search && selectedCategory === 'All' && <button className="btn" type="button" onClick={handleOpenNewNote}>Write your first note</button>}
            </Empty>
          ) : (
            <div className="note-grid">
              {filteredNotes.map((note) => (
                <div className="note-card" key={note._id}>
                  <span className="chip" style={{ alignSelf: 'flex-start' }}>{note.category || 'Note'}</span>
                  <h3>{note.title}</h3>
                  <p>{excerpt(note)}{(note.summary || note.aiSummary || note.content).length > 170 ? '…' : ''}</p>
                  {note.tags?.length > 0 && <div className="chips">{note.tags.slice(0, 3).map((t) => <span className="chip" key={t}>{t}</span>)}{note.tags.length > 3 && <span className="chip">+{note.tags.length - 3}</span>}</div>}
                  <div className="note-foot">
                    <span className="meta">{formatTimeAgo(note.updatedAt || note.createdAt)}</span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn ghost small" type="button" onClick={() => handleOpenReadModal(note)}>Read</button>
                      <button className="btn ghost small" type="button" onClick={() => handleOpenEditNote(note)}>Edit</button>
                      <button className="btn ghost small" type="button" aria-label={`Delete ${note.title}`} onClick={() => handleDeleteNoteClick(note._id)}>Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {isReadModalOpen && selectedReadNote && (
        <div className="modal-back show" role="dialog" aria-modal="true" aria-label={selectedReadNote.title} onClick={handleCloseReadModal}>
          <div className="modal" style={{ maxWidth: 720, width: '100%', maxHeight: '88vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <span className="chip">{selectedReadNote.category || 'Note'}</span>
            <h3 style={{ fontSize: 21, margin: '10px 0 2px' }}>{selectedReadNote.title}</h3>
            <p className="hint">Created {new Date(selectedReadNote.createdAt).toLocaleString()}</p>
            {(selectedReadNote.summary || selectedReadNote.aiSummary) && (
              <div style={{ background: 'var(--teal-soft)', border: '1px solid var(--teal-line)', borderRadius: 11, padding: '12px 14px', margin: '16px 0' }}>
                <p className="mono" style={{ margin: '0 0 4px', color: 'var(--teal-dark)' }}>Summary</p>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>{selectedReadNote.summary || selectedReadNote.aiSummary}</p>
              </div>
            )}
            <div style={{ whiteSpace: 'pre-wrap', fontSize: 14.5, lineHeight: 1.7, color: 'var(--muted)', margin: '14px 0' }}>{selectedReadNote.content}</div>
            {selectedReadNote.tags?.length > 0 && <div className="chips" style={{ marginBottom: 6 }}>{selectedReadNote.tags.map((t) => <span className="chip" key={t}>{t}</span>)}</div>}
            <div className="actions">
              <button className="btn ghost" type="button" onClick={() => handleSpeak(selectedReadNote._id, selectedReadNote.content)}>{activeSpeakingId === selectedReadNote._id ? 'Stop listening' : 'Listen'}</button>
              <button className="btn" type="button" onClick={handleCloseReadModal} autoFocus>Close</button>
            </div>
          </div>
        </div>
      )}

      <Confirm open={deleteNoteId !== null} title="Delete this note?" text="This also removes its summary and tags. It cannot be undone." confirmLabel="Delete" danger onConfirm={confirmDeleteNote} onClose={() => setDeleteNoteId(null)} />
    </AppShell>
  );
};

export default Notes;
