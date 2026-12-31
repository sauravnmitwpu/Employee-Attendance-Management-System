import React, { useEffect, useState } from 'react';
import { X, Sparkles, Loader2 } from 'lucide-react';
import { LeaveRecord, api } from '../api.ts';

interface LeaveReviewModalProps {
  leave: LeaveRecord | null;
  decision: 'approved' | 'rejected' | null;
  onClose: () => void;
  onReviewed: () => void;
}

export const LeaveReviewModal: React.FC<LeaveReviewModalProps> = ({
  leave,
  decision,
  onClose,
  onReviewed,
}) => {
  const [comment, setComment] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setComment('');
    setError('');
  }, [leave, decision]);

  if (!leave || !decision) return null;

  const handleDraftReply = async () => {
    setError('');
    setDrafting(true);
    try {
      const res = await api.draftLeaveMessage({
        mode: 'admin_review',
        leaveType: leave.leaveType,
        startDate: leave.startDate,
        endDate: leave.endDate,
        decision,
        employeeName: leave.employeeDetails?.name || 'employee',
        notes: comment.trim() || `Employee requested leave stating: ${leave.reason}`,
      });
      setComment(res.draft);
    } catch (err: any) {
      setError(err.message || 'Could not draft review comment.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.updateLeaveStatus(leave._id, decision, comment.trim());
      onReviewed();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save review decision.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/40">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
            {decision === 'approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
          </h3>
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

          <div className="bg-[#F7F6F3] border border-[#E2DDD4] rounded-md p-3.5 text-xs text-[#4B515A] space-y-1">
            <p className="font-semibold text-[#1C1F24]">{leave.employeeDetails?.name}</p>
            <p className="capitalize">
              {leave.leaveType} ·{' '}
              <span className="font-mono">
                {leave.startDate} to {leave.endDate}
              </span>{' '}
              ({leave.daysCount} day{leave.daysCount === 1 ? '' : 's'})
            </p>
            <p className="pt-1 text-[#1C1F24]">{leave.reason}</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-[#5E646E]">Reviewer comment</label>
              <button
                type="button"
                onClick={handleDraftReply}
                disabled={drafting}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1F3A52] hover:text-[#9A5B2F] disabled:opacity-60"
              >
                {drafting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                <span>Draft with AI</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add an optional note explaining this decision..."
              className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            />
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
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white rounded-md transition-colors disabled:opacity-60 ${
                decision === 'approved'
                  ? 'bg-[#166534] hover:bg-[#14532D]'
                  : 'bg-[#991B1B] hover:bg-[#7F1D1D]'
              }`}
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm {decision === 'approved' ? 'Approval' : 'Rejection'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
