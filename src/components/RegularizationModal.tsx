import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { api } from '../api.ts';

interface RegularizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const RegularizationModal: React.FC<RegularizationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const [date, setDate] = useState(yesterday);
  const [checkInTime, setCheckInTime] = useState('09:00');
  const [checkOutTime, setCheckOutTime] = useState('17:30');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.regularizeAttendance({ date, checkInTime, checkOutTime, reason: reason.trim() });
      setReason('');
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Regularization request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/40">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <div>
            <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
              Request Attendance Adjustment
            </h3>
            <p className="text-xs text-[#5E646E] mt-0.5">
              Correct a missed check-in or check-out timestamp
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
            <label className="block text-xs font-medium text-[#5E646E] mb-1">Attendance date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Check-in (UTC)</label>
              <input
                type="time"
                required
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Check-out (UTC)</label>
              <input
                type="time"
                required
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5E646E] mb-1">Justification</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why the original timestamp needs correction..."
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
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Submit Adjustment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
