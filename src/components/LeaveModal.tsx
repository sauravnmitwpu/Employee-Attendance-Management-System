import React, { useState } from 'react';
import { X, Sparkles, Loader2 } from 'lucide-react';
import { api } from '../api.ts';

interface LeaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}

export const LeaveModal: React.FC<LeaveModalProps> = ({ isOpen, onClose, onSubmitted }) => {
  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [leaveType, setLeaveType] = useState<'annual' | 'sick' | 'personal' | 'unpaid'>('annual');
  const [reason, setReason] = useState('');
  const [policyTip, setPolicyTip] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAiDraft = async () => {
    if (!reason.trim()) {
      setError('Write a few rough words in the reason field first so AI can polish it.');
      return;
    }
    setError('');
    setDrafting(true);
    setPolicyTip('');
    try {
      const res = await api.draftLeaveMessage({
        mode: 'employee_request',
        leaveType,
        startDate,
        endDate,
        notes: reason.trim(),
      });
      setReason(res.draft);
      if (res.policyNote) setPolicyTip(res.policyNote);
    } catch (err: any) {
      setError(err.message || 'AI drafting failed.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.submitLeave({ startDate, endDate, leaveType, reason: reason.trim() });
      setReason('');
      setPolicyTip('');
      onSubmitted();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit leave request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/40">
      <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <div>
            <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
              Submit Leave Request
            </h3>
            <p className="text-xs text-[#5E646E] mt-0.5">
              Includes optional AI assistance for policy-ready justifications
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#5E646E] hover:text-[#1C1F24] hover:bg-[#F7F6F3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-[#5E646E] mb-1">Leave category</label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as any)}
              className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            >
              <option value="annual">Annual leave</option>
              <option value="sick">Sick / medical leave</option>
              <option value="personal">Personal leave</option>
              <option value="unpaid">Unpaid leave</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Start date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">End date</label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-[#5E646E]">Justification &amp; handoff notes</label>
              <button
                type="button"
                onClick={handleAiDraft}
                disabled={drafting}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1F3A52] hover:text-[#9A5B2F] disabled:opacity-60 transition-colors"
              >
                {drafting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                <span>Refine with AI</span>
              </button>
            </div>
            <textarea
              required
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Write a brief note (e.g., going home for sister wedding, handoff to Priya) and click Refine with AI if desired."
              className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98]"
            />
            {policyTip && (
              <p className="mt-2 text-xs text-[#1F3A52] bg-[#F7F6F3] border border-[#E2DDD4] rounded-md px-3 py-2">
                Policy note: {policyTip}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2DDD4]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#4B515A] hover:text-[#1C1F24]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Submit Request</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
