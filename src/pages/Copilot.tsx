import React, { useEffect, useRef, useState } from 'react';
import { Send, Plus, Trash2, Loader2, Sparkles } from 'lucide-react';
import { AiChatSession, api } from '../api.ts';

const SUGGESTED_PROMPTS = [
  'Which employees have the most late arrivals over the past 14 days?',
  'Who is accumulating the highest overtime hours right now?',
  'Summarize all pending leave requests and department impact.',
  'How is today’s attendance rate comparing across departments?',
];

export const Copilot: React.FC = () => {
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<AiChatSession | null>(null);
  const [input, setInput] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = async () => {
    setLoadingList(true);
    try {
      const res = await api.getAiChatSessions();
      setSessions(res.sessions);
      if (res.sessions.length > 0 && !activeSession) {
        setActiveSession(res.sessions[0]);
      }
    } catch (err: any) {
      setError(err.message || 'Could not load conversation history.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages?.length, sending]);

  const handleNewSession = async () => {
    setError('');
    try {
      const res = await api.createAiChatSession('New Workforce Inquiry');
      setSessions((prev) => [res.session, ...prev]);
      setActiveSession(res.session);
    } catch (err: any) {
      setError(err.message || 'Could not create conversation.');
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await api.deleteAiChatSession(id);
      const next = sessions.filter((s) => s._id !== id);
      setSessions(next);
      if (activeSession?._id === id) setActiveSession(next[0] || null);
    } catch (err: any) {
      setError(err.message || 'Failed to delete session.');
    }
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    setInput('');
    setError('');
    setSending(true);
    try {
      const res = await api.sendAiChatMessage({
        sessionId: activeSession?._id,
        message: text,
      });
      setActiveSession(res.session);
      setSessions((prev) => {
        const exists = prev.some((s) => s._id === res.session._id);
        if (!exists) return [res.session, ...prev];
        return [res.session, ...prev.filter((s) => s._id !== res.session._id)];
      });
    } catch (err: any) {
      setError(err.message || 'AI Copilot request failed.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">
            AI Workforce Copilot
          </h1>
          <p className="mt-1 text-sm text-[#5E646E]">
            Ask natural-language questions grounded directly in live MongoDB attendance, overtime, and leave collections.
          </p>
        </div>

        <button
          onClick={handleNewSession}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F3A52] bg-[#FFFFFF] border border-[#E2DDD4] hover:bg-[#EFECE6] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Thread</span>
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-[540px]">
        {/* Left thread history */}
        <aside className="lg:col-span-4 xl:col-span-3 editorial-card p-3 flex flex-col">
          <p className="px-2 py-1.5 text-xs font-medium text-[#5E646E]">Recent inquiries</p>
          <div className="mt-1 space-y-1 overflow-y-auto flex-1">
            {loadingList ? (
              <div className="p-4 text-xs text-[#5E646E]">Loading history...</div>
            ) : sessions.length === 0 ? (
              <div className="p-4 text-xs text-[#5E646E]">
                No saved conversations yet. Ask your first question on the right.
              </div>
            ) : (
              sessions.map((s) => (
                <div
                  key={s._id}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md cursor-pointer transition-colors ${
                    activeSession?._id === s._id
                      ? 'bg-[#EFECE6] text-[#1C1F24]'
                      : 'text-[#4B515A] hover:bg-[#F7F6F3]'
                  }`}
                  onClick={() => setActiveSession(s)}
                >
                  <span className="text-xs font-medium truncate">{s.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSession(s._id);
                    }}
                    aria-label="Delete thread"
                    className="opacity-0 group-hover:opacity-100 p-1 text-[#5E646E] hover:text-[#991B1B] transition-opacity shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Right chat panel */}
        <section className="lg:col-span-8 xl:col-span-9 editorial-card flex flex-col overflow-hidden">
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[460px]">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="py-8 max-w-xl mx-auto text-center space-y-5">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A5B2F]">
                  <Sparkles className="w-4 h-4" />
                  <span>Grounded in live Mongoose records</span>
                </div>
                <h2 className="font-serif-display text-2xl font-semibold text-[#1C1F24]">
                  What would you like to examine?
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left pt-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSend(prompt)}
                      className="p-3 text-xs text-[#32373F] bg-[#F7F6F3] border border-[#E2DDD4] rounded-md hover:border-[#1F3A52]/50 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#1F3A52] text-white'
                        : 'bg-[#F7F6F3] text-[#1C1F24] border border-[#E2DDD4]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="mt-1 text-[11px] font-mono text-[#8A8F98]">
                    {msg.role === 'user' ? 'You' : 'Copilot'}
                    {msg.snapshotLabel ? ` · ${msg.snapshotLabel}` : ''}
                  </span>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#5E646E] bg-[#F7F6F3] border border-[#E2DDD4] rounded-lg px-4 py-3 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F3A52]" />
                <span>Analyzing live MongoDB snapshot...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-4 border-t border-[#E2DDD4] bg-[#F7F6F3] flex items-center gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about late arrivals, overtime, pending leaves, or department attendance..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
