import React, { useEffect, useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { LeaveBalances, LeaveRecord, User, api } from '../api.ts';
import { LeaveModal } from '../components/LeaveModal.tsx';
import { LeaveReviewModal } from '../components/LeaveReviewModal.tsx';
import { Avatar } from '../components/Avatar.tsx';

interface LeavesProps {
  currentUser: User;
}

export const Leaves: React.FC<LeavesProps> = ({ currentUser }) => {
  const isAdmin = currentUser.role === 'admin';
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [balances, setBalances] = useState<LeaveBalances | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    leave: LeaveRecord;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const res = await api.getAllLeaves({
          status: statusFilter !== 'all' ? statusFilter : undefined,
        });
        setLeaves(res.leaves);
      } else {
        const [myLeaves, myBalances] = await Promise.all([
          api.getMyLeaves(),
          api.getLeaveBalances(),
        ]);
        const filtered =
          statusFilter === 'all'
            ? myLeaves.leaves
            : myLeaves.leaves.filter((l) => l.status === statusFilter);
        setLeaves(filtered);
        setBalances(myBalances.balances);
      }
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Failed to load leave records.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, isAdmin]);

  const statusColor = (status: LeaveRecord['status']) => {
    if (status === 'approved') return 'text-[#166534]';
    if (status === 'rejected') return 'text-[#991B1B]';
    return 'text-[#B45309]';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">
            Leave Management
          </h1>
          <p className="mt-1 text-sm text-[#5E646E]">
            {isAdmin
              ? 'Review pending requests and draft clear decisions with AI assistance.'
              : 'Track annual quotas and submit leave applications with AI drafting support.'}
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Request</span>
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

      {/* Employee Balance Strip */}
      {!isAdmin && balances && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'Annual leave', data: balances.annual },
            { label: 'Sick leave', data: balances.sick },
            { label: 'Personal leave', data: balances.personal },
          ].map((item) => {
            const pct = item.data.total > 0 ? Math.round((item.data.used / item.data.total) * 100) : 0;
            return (
              <div key={item.label} className="editorial-card p-5">
                <div className="flex items-center justify-between text-xs text-[#5E646E]">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums">{item.data.used} used</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1F24] tabular-nums">
                  {item.data.remaining}{' '}
                  <span className="text-xs font-sans font-normal text-[#5E646E]">
                    of {item.data.total} days remaining
                  </span>
                </p>
                <div className="mt-3 h-1.5 w-full bg-[#EFECE6] rounded-full overflow-hidden">
                  <div className="h-full bg-[#1F3A52] rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-[#EFECE6] rounded-md border border-[#E2DDD4]">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-[#FFFFFF] text-[#1F3A52]'
                  : 'text-[#5E646E] hover:text-[#1C1F24]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono text-[#5E646E] tabular-nums">
          {leaves.length} request{leaves.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Editorial List of Requests */}
      <section className="editorial-card divide-y divide-[#E2DDD4]">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-[#5E646E] gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading leave requests...</span>
          </div>
        ) : leaves.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-[#1C1F24]">No leave requests match this filter</p>
            <p className="text-xs text-[#5E646E] mt-1">Submit a new request or choose a different status tab.</p>
          </div>
        ) : (
          leaves.map((leave) => (
            <article
              key={leave._id}
              className="p-5 flex flex-col md:flex-row md:items-start md:justify-between gap-4 hover:bg-[#F7F6F3]/60 transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <Avatar
                  src={leave.employeeDetails?.avatarUrl}
                  name={leave.employeeDetails?.name || currentUser.name}
                  size="md"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5E646E]">
                    <span className="text-sm font-semibold text-[#1C1F24]">
                      {leave.employeeDetails?.name || currentUser.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-medium text-[#1F3A52]">{leave.leaveType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {leave.startDate} to {leave.endDate} ({leave.daysCount}d)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold capitalize ${statusColor(leave.status)}`}>
                      {leave.status}
                    </span>
                  </div>
                  <p className="text-sm text-[#32373F] leading-relaxed">{leave.reason}</p>
                  {leave.reviewerComment && (
                    <p className="text-xs text-[#5E646E] pt-1">
                      Reviewer note: <span className="text-[#1C1F24]">{leave.reviewerComment}</span>
                      {leave.reviewerName && ` — ${leave.reviewerName}`}
                    </p>
                  )}
                </div>
              </div>

              {isAdmin && leave.status === 'pending' && (
                <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
                  <button
                    onClick={() => setReviewTarget({ leave, decision: 'approved' })}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#166534] hover:bg-[#14532D] rounded-md transition-colors whitespace-nowrap"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => setReviewTarget({ leave, decision: 'rejected' })}
                    className="px-3.5 py-1.5 text-xs font-medium text-[#991B1B] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors whitespace-nowrap"
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      <LeaveModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => {
          setToast({ type: 'ok', text: 'Leave request submitted for review.' });
          loadData();
        }}
      />

      <LeaveReviewModal
        leave={reviewTarget?.leave || null}
        decision={reviewTarget?.decision || null}
        onClose={() => setReviewTarget(null)}
        onReviewed={() => {
          setToast({ type: 'ok', text: `Leave request ${reviewTarget?.decision}.` });
          loadData();
        }}
      />
    </div>
  );
};
