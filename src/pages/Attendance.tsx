import React, { useEffect, useState } from 'react';
import { CalendarClock, Loader2 } from 'lucide-react';
import { AttendanceRecord, User, api } from '../api.ts';
import { AttendanceTable } from '../components/AttendanceTable.tsx';
import { RegularizationModal } from '../components/RegularizationModal.tsx';

interface AttendanceProps {
  currentUser: User;
}

export const Attendance: React.FC<AttendanceProps> = ({ currentUser }) => {
  const isAdmin = currentUser.role === 'admin';
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [selectedEmp, setSelectedEmp] = useState('all');
  const [selectedDate, setSelectedDate] = useState('');
  const [regFilter, setRegFilter] = useState<'all' | 'pending'>('all');
  const [loading, setLoading] = useState(true);
  const [isRegOpen, setIsRegOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getAttendanceHistory({
        employeeId: isAdmin && selectedEmp !== 'all' ? selectedEmp : undefined,
        date: selectedDate || undefined,
        regularization: regFilter === 'pending' ? 'pending' : undefined,
      });
      setRecords(res.history);
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Failed to load attendance records.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      api.getEmployees().then((res) => setEmployees(res.employees)).catch(() => {});
    }
  }, [isAdmin]);

  useEffect(() => {
    loadHistory();
  }, [selectedEmp, selectedDate, regFilter]);

  const handleReviewReg = async (record: AttendanceRecord, status: 'approved' | 'rejected') => {
    setToast(null);
    try {
      const res = await api.reviewRegularization(
        record._id,
        status,
        status === 'approved' ? 'Verified and updated.' : 'Unable to approve requested timestamp.'
      );
      setToast({ type: 'ok', text: res.message });
      await loadHistory();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Adjustment review failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">
            Attendance Ledger
          </h1>
          <p className="mt-1 text-sm text-[#5E646E]">
            {isAdmin
              ? 'Organization-wide daily logs, punctuality records, and adjustment reviews.'
              : 'Your verified check-in history and punch adjustment requests.'}
          </p>
        </div>

        <button
          onClick={() => setIsRegOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <CalendarClock className="w-3.5 h-3.5" />
          <span>Request Adjustment</span>
        </button>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between px-4 py-3 text-xs rounded-md border ${
            toast.type === 'ok'
              ? 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]'
              : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="font-semibold ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="editorial-card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-[#5E646E]">Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
          />
          {selectedDate && (
            <button
              onClick={() => setSelectedDate('')}
              className="text-xs text-[#1F3A52] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        {isAdmin && (
          <>
            <select
              value={selectedEmp}
              onChange={(e) => setSelectedEmp(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
            >
              <option value="all">All employees</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-0.5 bg-[#EFECE6] rounded-md border border-[#E2DDD4]">
              {(['all', 'pending'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setRegFilter(mode)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    regFilter === mode
                      ? 'bg-[#FFFFFF] text-[#1F3A52]'
                      : 'text-[#5E646E] hover:text-[#1C1F24]'
                  }`}
                >
                  {mode === 'all' ? 'All records' : 'Pending adjustments'}
                </button>
              ))}
            </div>
          </>
        )}

        <span className="ml-auto text-xs font-mono text-[#5E646E] tabular-nums">
          {records.length} record{records.length === 1 ? '' : 's'}
        </span>
      </div>

      <section className="editorial-card px-5 py-2">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-[#5E646E] gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading attendance ledger...</span>
          </div>
        ) : (
          <AttendanceTable
            records={records}
            showEmployee={isAdmin}
            isAdmin={isAdmin}
            onReviewRegularization={isAdmin ? handleReviewReg : undefined}
          />
        )}
      </section>

      <RegularizationModal
        isOpen={isRegOpen}
        onClose={() => setIsRegOpen(false)}
        onSuccess={() => {
          setToast({ type: 'ok', text: 'Attendance adjustment submitted successfully.' });
          loadHistory();
        }}
      />
    </div>
  );
};
