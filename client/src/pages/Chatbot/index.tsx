import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { toast } from 'react-toastify';
import { chatbotService } from '../../services/chatbotService';
import type { ChatMessage, ChatSession } from '../../services/chatbotService';
import { useAuth } from '../../context/AuthContext';
import { extractInitials, isQuotaError } from '../../utils/helpers';
import AppShell from '../../components/Light/AppShell';
import { Confirm } from '../../components/Light/ui';
import { StillLoading } from '../../components/Light/PageState';

// ─── Inline markdown renderer ─────────────────────────────────────────────────
const inlineMd = (text: string): React.ReactNode => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    return p;
  });
};

const renderMd = (text: string): React.ReactNode[] => {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) { code.push(lines[i]); i++; }
      out.push(<pre key={i}>{lang && <span className="lang">{lang}</span>}<code>{code.join('\n')}</code></pre>);
    } else if (l.startsWith('### ')) {
      out.push(<p key={i} className="md-h">{l.slice(4)}</p>);
    } else if (l.startsWith('## ')) {
      out.push(<p key={i} className="md-h">{l.slice(3)}</p>);
    } else if (l.match(/^[-*] /)) {
      out.push(<div key={i} className="md-li"><span>•</span><span>{inlineMd(l.slice(2))}</span></div>);
    } else if (l.match(/^\d+\. /)) {
      const num = l.match(/^(\d+)\. /)?.[1];
      out.push(<div key={i} className="md-li"><span>{num}.</span><span>{inlineMd(l.replace(/^\d+\. /, ''))}</span></div>);
    } else if (l.trim() === '') {
      out.push(<div key={i} style={{ height: 6 }} />);
    } else {
      out.push(<p key={i}>{inlineMd(l)}</p>);
    }
    i++;
  }
  return out;
};

const TypingDots: React.FC = () => (
  <span className="typing" aria-label="CareerGPT is typing"><i /><i /><i /></span>
);

const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

// ─── Main ─────────────────────────────────────────────────────────────────────
const AIMentorChat: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state || {}) as { prefillMessage?: string, fromFlow?: boolean };

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [newIdx, setNewIdx] = useState(-1);
  const { user } = useAuth();
  const [confirmModalState, setConfirmModalState] = useState<{ type: 'delete' | 'unsave'; sessionId: string } | null>(null);
  
  // New States for Tab and Settings
  const [activeTab, setActiveTab] = useState<'mentor' | 'saved'>('mentor');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);

  const inputRef = useRef(input);
  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      let silenceTimer: any = null;

      const resetSilenceTimer = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          rec.stop();
        }, 3000);
      };

      let baseInput = '';

      rec.onstart = () => {
        setIsListening(true);
        baseInput = inputRef.current;
        resetSilenceTimer();
      };

      rec.onresult = (event: any) => {
        resetSilenceTimer();
        let accumulatedTranscript = '';
        for (let i = 0; i < event.results.length; ++i) {
          accumulatedTranscript += event.results[i][0].transcript;
        }
        setInput(() => {
          const prefix = baseInput.trim();
          const spoken = accumulatedTranscript.trim();
          return prefix ? `${prefix} ${spoken}` : spoken;
        });
      };

      rec.onerror = (e: any) => {
        console.error('Speech recognition error', e);
        setIsListening(false);
        if (silenceTimer) {
          clearTimeout(silenceTimer);
          silenceTimer = null;
        }
      };

      rec.onend = () => {
        setIsListening(false);
        if (silenceTimer) {
          clearTimeout(silenceTimer);
          silenceTimer = null;
        }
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

  const handleToggleListen = () => {
    if (!recognition) {
      toast.error('Speech recognition is not supported in this browser.');
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      try {
        recognition.start();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleEnhancePrompt = async () => {
    if (!input.trim() || isEnhancing) return;
    try {
      setIsEnhancing(true);
      const res = await chatbotService.enhancePrompt(input);
      if (res.data && res.data.success && res.data.enhanced) {
        setInput(res.data.enhanced);
        toast.success('Prompt enhanced! 🪄');
      } else {
        toast.error('Failed to enhance prompt');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to enhance prompt');
    } finally {
      setIsEnhancing(false);
    }
  };

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const navType = useNavigationType();

  const handleSaveCurrentChat = async () => {
    if (!activeChatId) {
      toast.info('Start a conversation to save the chat!');
      return;
    }
    try {
      const res = await chatbotService.saveSession(activeChatId);
      const isSavedNow = res.data.isSaved;
      setSessions(prev => prev.map(s => s._id === activeChatId ? { ...s, isSaved: isSavedNow } : s));
      toast.success(res.data.message || 'Chat saved successfully!');
    } catch {
      toast.error('Failed to save the chat session');
    }
  };

  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    // If user navigates directly to Chatbot (independent use), start fresh
    if (navType === 'PUSH' && !navState.fromFlow && !navState.prefillMessage) {
      sessionStorage.removeItem('careergpt_chatbot_active_id');
      sessionStorage.removeItem('careergpt_chatbot_draft');
    }

    loadSessions();
  }, []);

  // Separate useEffect to handle actual session opening once on load, to keep hooks aligned
  useEffect(() => {
    const savedId = sessionStorage.getItem('careergpt_chatbot_active_id');
    const savedDraft = sessionStorage.getItem('careergpt_chatbot_draft');

    if (savedId) {
      openSession(savedId);
    }
    
    if (savedDraft) {
      setInput(savedDraft);
      textareaRef.current?.focus();
    } else if (navState.prefillMessage) {
      setInput(navState.prefillMessage);
      textareaRef.current?.focus();
      // Clear it from state so back/forward navigation doesn't prefill again
      navigate(location.pathname, { replace: true, state: { ...navState, prefillMessage: undefined } });
    }
  }, []);

  // Sync draft to sessionStorage
  useEffect(() => {
    if (input.trim()) {
      sessionStorage.setItem('careergpt_chatbot_draft', input);
    } else {
      sessionStorage.removeItem('careergpt_chatbot_draft');
    }
  }, [input]);

  useEffect(() => {
    // Scroll only the chat pane (never the page), and only once there is a conversation.
    const pane = bottomRef.current?.parentElement;
    if (pane && (messages.length > 0 || loading)) pane.scrollTo({ top: pane.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const loadSessions = async () => {
    setSessionsError(false);
    try {
      const r = await chatbotService.getSessions();
      setSessions(r.data.sessions || []);
    } catch { setSessionsError(true); }
    finally { setSessionsLoading(false); }
  };

  const openSession = async (id: string) => {
    try {
      const r = await chatbotService.getSession(id);
      setActiveChatId(id);
      sessionStorage.setItem('careergpt_chatbot_active_id', id);
      setMessages(r.data.chat.messages || []);
    } catch { toast.error('Failed to load conversation'); }
  };

  const newChat = () => { 
    setActiveChatId(null); 
    sessionStorage.removeItem('careergpt_chatbot_active_id'); 
    setMessages([]); 
    setActiveTab('mentor');
    textareaRef.current?.focus(); 
  };

  const send = useCallback(async (override?: string) => {
    const msg = (override ?? input).trim();
    if (!msg || loading) return;
    setInput('');
    const userMsg: ChatMessage = { role: 'user', content: msg };
    setMessages(p => { setNewIdx(p.length); return [...p, userMsg]; });
    setLoading(true);
    try {
      const r = await chatbotService.sendMessage(msg, activeChatId ?? undefined);
      const { chatId, message: reply } = r.data;
      if (!activeChatId) { 
        setActiveChatId(chatId); 
        sessionStorage.setItem('careergpt_chatbot_active_id', chatId);
        loadSessions(); 
      }
      setMessages(p => { setNewIdx(p.length); return [...p, { role: 'assistant', content: reply }]; });
    } catch (err) {
      if (!isQuotaError(err)) toast.error('Error generating response');
      setMessages(p => p.filter(m => m !== userMsg));
      setInput(msg);
    } finally {
      setLoading(false);
    }
  }, [input, loading, activeChatId]);

  const isCurrentChatSaved = sessions.find(s => s._id === activeChatId)?.isSaved || false;
  const visibleSessions = activeTab === 'saved' ? sessions.filter(s => s.isSaved) : sessions;
  const me = user ? extractInitials(user.name) : 'ME';

  const confirmAction = async () => {
    if (!confirmModalState) return;
    const { type, sessionId } = confirmModalState;
    setConfirmModalState(null);
    if (type === 'delete') {
      try {
        await chatbotService.deleteSession(sessionId);
        setSessions(p => p.filter(s => s._id !== sessionId));
        if (activeChatId === sessionId) newChat();
        toast.success('Conversation deleted');
      } catch { toast.error('Failed to delete conversation'); }
    } else {
      try {
        const res = await chatbotService.saveSession(sessionId);
        setSessions(prev => prev.map(item => item._id === sessionId ? { ...item, isSaved: res.data.isSaved } : item));
        toast.success('Removed from Saved Chats');
      } catch { toast.error('Failed to update session'); }
    }
  };

  return (
    <AppShell wide>
      <div className="main-head" style={{ marginBottom: 16 }}>
        <div><h2>Career Chatbot</h2><p>Ask about your resume, interviews, job matches and what to learn next.</p></div>
      </div>
      <div className="chat-layout">
        <div className="convo-panel">
          <button className="btn" type="button" onClick={newChat}>+ New conversation</button>
          <div className="seg" role="group" aria-label="Conversation filter" style={{ marginTop: 14, width: '100%' }}>
            <button type="button" style={{ flex: 1 }} aria-pressed={activeTab === 'mentor'} onClick={() => setActiveTab('mentor')}>All</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={activeTab === 'saved'} onClick={() => setActiveTab('saved')}>Saved</button>
          </div>
          <div className="convo-list">
            {sessionsLoading && (
              <div aria-busy="true" aria-label="Loading conversations" style={{ padding: '6px 2px' }}>
                {[0, 1, 2, 3].map((i) => <div className="skel" key={i} style={{ height: 44, marginBottom: 10 }} />)}
                <StillLoading />
              </div>
            )}
            {!sessionsLoading && sessionsError && (
              <div style={{ padding: '10px 4px' }}>
                <p className="hint">Couldn't load your conversations.</p>
                <button className="btn ghost small" type="button" style={{ marginTop: 8 }} onClick={() => { setSessionsLoading(true); void loadSessions(); }}>Retry</button>
              </div>
            )}
            {!sessionsLoading && !sessionsError && visibleSessions.length === 0 && (
              <p className="hint" style={{ padding: '10px 4px' }}>
                {activeTab === 'saved' ? 'No saved chats yet. Open a conversation and press Save.' : 'No conversations yet. Ask your first question.'}
              </p>
            )}
            {visibleSessions.map(s => (
              <div key={s._id} className={`convo-wrap${activeChatId === s._id ? ' active' : ''}`}>
                <button type="button" className={`convo${activeChatId === s._id ? ' active' : ''}`} onClick={() => openSession(s._id)}>
                  <b>{s.isSaved ? '★ ' : ''}{s.title || 'Conversation'}</b>
                  <span>{when(s.updatedAt || s.createdAt)}</span>
                </button>
                <button type="button" className="convo-del" aria-label={`Delete ${s.title || 'conversation'}`} onClick={() => setConfirmModalState({ type: 'delete', sessionId: s._id })}>✕</button>
              </div>
            ))}
          </div>
        </div>

        <div className="chat-panel">
          {(navState.fromFlow || activeChatId) && (
            <div className="chat-bar">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {navState.fromFlow && <button className="btn ghost small" type="button" onClick={() => navigate('/jobs', { state: { restoreJobsState: true } })}>← Back to Jobs</button>}
                {navState.fromFlow && <button className="btn ghost small" type="button" onClick={() => navigate('/interview', { state: { fromFlow: true } })}>Prepare for interview</button>}
              </div>
              {activeChatId && (
                <button className="btn ghost small save-btn" type="button" aria-pressed={isCurrentChatSaved} onClick={handleSaveCurrentChat}>
                  {isCurrentChatSaved ? 'Saved ✓' : 'Save chat'}
                </button>
              )}
            </div>
          )}
          <div className="chat-scroll">
            {messages.length === 0 && (
              <>
                <h2>Ready when you are.</h2>
                <p className="lede">Ask about your resume, applications, interviews, or what to learn next. I can see your resume and job matches.</p>
                <div className="chips">
                  {['Improve my resume', 'Prepare for an interview', 'Find my skills gap', 'Generate a roadmap'].map((action) => (
                    <button key={action} className="chip" type="button" onClick={() => send(`Help me ${action.replace(/^(Improve|Prepare|Find|Generate) (for )?/i, (m) => m.toLowerCase())}`)}>{action}</button>
                  ))}
                </div>
              </>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role === 'user' ? 'me' : 'ai'}${i >= newIdx ? ' new' : ''}`}>
                <span className="who-av">{m.role === 'user' ? me : 'C'}</span>
                <div className="bubble">{m.role === 'user' ? m.content : renderMd(m.content)}</div>
              </div>
            ))}
            {loading && (
              <div className="msg ai"><span className="who-av">C</span><div className="bubble"><TypingDots /></div></div>
            )}
            <div ref={bottomRef} />
          </div>

          <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Ask CareerGPT anything... (Shift+Enter for a new line)"
              aria-label="Ask CareerGPT anything"
              style={{ fieldSizing: 'content' } as React.CSSProperties}
            />
            <button type="button" className="icon-tool" onClick={handleEnhancePrompt} disabled={isEnhancing || !input.trim()} aria-label="Enhance prompt" title={input.trim() ? 'Enhance prompt' : 'Type a prompt to enhance'}>
              {isEnhancing ? <span className="spinner on" style={{ borderColor: 'var(--teal-line)', borderTopColor: 'var(--teal)' }} /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>}
            </button>
            <button type="button" className={`icon-tool${isListening ? ' live' : ''}`} onClick={handleToggleListen} aria-label={isListening ? 'Stop voice input' : 'Voice input'} aria-pressed={isListening} title={isListening ? 'Listening… click to stop' : 'Voice input'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
            <button className="send-btn" type="submit" aria-label="Send message" disabled={!input.trim() || loading}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none"><path d="M12 19V5m0 0-6 6m6-6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </form>
          <div className="composer-note">CareerGPT can make mistakes. Check anything important before you send it to an employer.</div>
        </div>
      </div>

      <Confirm
        open={confirmModalState !== null}
        title={confirmModalState?.type === 'delete' ? 'Delete conversation?' : 'Remove from saved chats?'}
        text={confirmModalState?.type === 'delete'
          ? 'This permanently deletes the conversation. It cannot be undone.'
          : 'The conversation stays in your history; it just leaves your Saved list.'}
        confirmLabel={confirmModalState?.type === 'delete' ? 'Delete' : 'Remove'}
        danger={confirmModalState?.type === 'delete'}
        onConfirm={confirmAction}
        onClose={() => setConfirmModalState(null)}
      />
    </AppShell>
  );
};

export default AIMentorChat;
