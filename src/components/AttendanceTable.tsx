import React from 'react';
import { AttendanceRecord } from '../api.ts';
import { Avatar } from './Avatar.tsx';

interface AttendanceTableProps {
  records: AttendanceRecord[];
  showEmployee?: boolean;
  isAdmin?: boolean;
  onReviewRegularization?: (record: AttendanceRecord, status: 'approved' | 'rejected') => void;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
  records,
  showEmployee = true,
  isAdmin = false,
  onReviewRegularization,
}) => {
  if (records.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm font-medium text-[#1C1F24]">No attendance entries found</p>
        <p className="text-xs text-[#5E646E] mt-1">Adjust your date filter or check in to create today's record.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E2DDD4] text-xs font-medium text-[#5E646E]">
            {showEmployee && <th className="py-3 pr-4">Employee</th>}
            <th className="py-3 px-3">Date</th>
            <th className="py-3 px-3">Check In</th>
            <th className="py-3 px-3">Check Out</th>
            <th className="py-3 px-3 text-right">Hours</th>
            <th className="py-3 px-3">Status</th>
            {isAdmin && onReviewRegularization && <th className="py-3 pl-3 text-right">Adjustment</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2DDD4] text-sm">
          {records.map((rec) => {
            const hasPendingReg = rec.regularization?.requested && rec.regularization.status === 'pending';
            return (
              <tr key={rec._id} className="hover:bg-[#F7F6F3]/80 transition-colors">
                {showEmployee && (
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5 min-w-[180px]">
                      <Avatar
                        src={rec.employeeDetails?.avatarUrl}
                        name={rec.employeeDetails?.name || 'Employee'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[#1C1F24] truncate">
                          {rec.employeeDetails?.name || 'Unknown'}
                        </p>
                        <p className="text-xs text-[#5E646E] truncate">
                          {rec.employeeDetails?.department || '—'}
                        </p>
                      </div>
                    </div>
                  </td>
                )}
                <td className="py-3 px-3 font-mono text-xs text-[#1C1F24] tabular-nums whitespace-nowrap">
                  {rec.date}
                </td>
                <td className="py-3 px-3 font-mono text-xs text-[#1C1F24] tabular-nums whitespace-nowrap">
                  {rec.checkIn
                    ? new Date(rec.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : '—'}
                  {rec.isLate && (
                    <span className="ml-2 text-[#B45309] font-sans font-medium">
                      +{rec.lateMinutes}m late
                    </span>
                  )}
                </td>
                <td className="py-3 px-3 font-mono text-xs text-[#1C1F24] tabular-nums whitespace-nowrap">
                  {rec.checkOut
                    ? new Date(rec.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'In progress'}
                </td>
                <td className="py-3 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                  <span className="text-[#1C1F24] font-medium">
                    {rec.workingHours ? `${rec.workingHours.toFixed(2)}` : '—'}
                  </span>
                  {Boolean(rec.overtimeHours && rec.overtimeHours > 0) && (
                    <span className="ml-1.5 text-[#9A5B2F]">(+{rec.overtimeHours?.toFixed(1)} OT)</span>
                  )}
                </td>
                <td className="py-3 px-3 text-xs whitespace-nowrap">
                  <span
                    className={`font-medium ${
                      rec.status === 'completed' ? 'text-[#166534]' : 'text-[#1F3A52]'
                    }`}
                  >
                    {rec.status === 'completed' ? 'Completed' : 'Checked in'}
                  </span>
                  {rec.regularization?.requested && (
                    <span className="text-[#5E646E]">
                      {' '}
                      · Adj. {rec.regularization.status}
                    </span>
                  )}
                </td>
                {isAdmin && onReviewRegularization && (
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    {hasPendingReg ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => onReviewRegularization(rec, 'approved')}
                          className="text-xs font-medium text-[#166534] hover:underline"
                          title={rec.regularization?.reason}
                        >
                          Approve
                        </button>
                        <span className="text-[#CFC8BC]">/</span>
                        <button
                          onClick={() => onReviewRegularization(rec, 'rejected')}
                          className="text-xs font-medium text-[#991B1B] hover:underline"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#8A8F98]">—</span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
