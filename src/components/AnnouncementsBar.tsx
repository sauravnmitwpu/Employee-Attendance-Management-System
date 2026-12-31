import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Sparkles, Loader2, X } from 'lucide-react';
import { Announcement, User, api } from '../api.ts';

interface AnnouncementsBarProps {
  currentUser: User;
}

export const AnnouncementsBar: React.FC<AnnouncementsBarProps> = ({ currentUser }) => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [aiNotes, setAiNotes] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAnnouncements = async () => {
    try {
      const res = await api.getAnnouncements();
      setAnnouncements(res.announcements);
    } catch {
      // Quiet fallback if unauthorized momentarily
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handleDraftWithAi = async () => {
    if (!aiNotes.trim()) {
      setError('Enter brief notes before drafting with AI.');
      return;
    }
    setError('');
    setDrafting(true);
    try {
      const res = await api.draftPolicyAnnouncement({ notes: aiNotes.trim(), audience: 'all staff' });
      setTitle(res.title);
      setMessage(res.message);
      setPriority(res.priority);
    } catch (err: any) {
      setError(err.message || 'Could not draft notice.');
    } finally {
      setDrafting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await api.createAnnouncement({ title: title.trim(), message: message.trim(), priority });
      setTitle('');
      setMessage('');
      setAiNotes('');
      setPriority('normal');
      setShowComposer(false);
      await loadAnnouncements();
    } catch (err: any) {
      setError(err.message || 'Failed to post announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a._id !== id));
    } catch (err: any) {
      setError(err.message || 'Failed to delete announcement.');
    }
  };

  const priorityLabel = (p: Announcement['priority']) => {
    if (p === 'urgent') return { text: 'Urgent', cls: 'text-[#991B1B]' };
    if (p === 'important') return { text: 'Important', cls: 'text-[#B45309]' };
    return { text: 'General', cls: 'text-[#5E646E]' };
  };

  return (
    <section className="editorial-card p-6">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2DDD4]">
        <div>
          <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
            Department Notices &amp; Policies
          </h3>
          <p className="text-xs text-[#5E646E] mt-0.5">
            Active workplace bulletins published to all accounts
          </p>
        </div>

        {currentUser.role === 'admin' && (
          <button
            onClick={() => setShowComposer((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F3A52] border border-[#E2DDD4] rounded-md hover:bg-[#F7F6F3] transition-colors whitespace-nowrap shrink-0"
          >
            {showComposer ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showComposer ? 'Close' : 'New Notice'}</span>
          </button>
        )}
      </div>

      {showComposer && currentUser.role === 'admin' && (
        <form onSubmit={handleCreate} className="mt-4 pb-5 border-b border-[#E2DDD4] space-y-3">
          {error && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="bg-[#F7F6F3] border border-[#E2DDD4] rounded-md p-3 space-y-2">
            <label className="block text-xs font-medium text-[#1C1F24]">
              Smart Policy Drafter (AI)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
                placeholder="e.g., Remote work Friday allowed this week, submit timesheets by 5pm"
                className="flex-1 px-3 py-2 text-xs bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98]"
              />
              <button
                type="button"
                onClick={handleDraftWithAi}
                disabled={drafting}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {drafting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Draft with AI</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notice headline"
              className="sm:col-span-2 px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            >
              <option value="normal">General priority</option>
              <option value="important">Important notice</option>
              <option value="urgent">Urgent alert</option>
            </select>
          </div>

          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write the full announcement message..."
            className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
            >
              {submitting ? 'Publishing...' : 'Publish Notice'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#E2DDD4] mt-1">
        {announcements.length === 0 ? (
          <p className="py-6 text-sm text-[#5E646E] text-center">No active notices published.</p>
        ) : (
          announcements.slice(0, 4).map((item) => {
            const meta = priorityLabel(item.priority);
            return (
              <article key={item._id} className="py-4 first:pt-4 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E646E]">
                    <span className={`font-semibold ${meta.cls}`}>{meta.text}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-[#1C1F24]">{item.title}</h4>
                  <p className="mt-1 text-sm text-[#4B515A] leading-relaxed">{item.message}</p>
                </div>
                {currentUser.role === 'admin' && (
                  <button
                    onClick={() => handleDelete(item._id)}
                    aria-label="Delete notice"
                    className="p-1.5 rounded-md text-[#5E646E] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
