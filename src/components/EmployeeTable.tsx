import React from 'react';
import { Pencil, UserCheck, UserX } from 'lucide-react';
import { User } from '../api.ts';
import { Avatar } from './Avatar.tsx';

interface EmployeeTableProps {
  employees: User[];
  currentUserId: string;
  onEdit: (emp: User) => void;
  onToggleStatus: (emp: User) => void;
}

export const EmployeeTable: React.FC<EmployeeTableProps> = ({
  employees,
  currentUserId,
  onEdit,
  onToggleStatus,
}) => {
  if (employees.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm font-medium text-[#1C1F24]">No matching team members</p>
        <p className="text-xs text-[#5E646E] mt-1">Try broadening your search or department filter.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-[#E2DDD4] text-xs font-medium text-[#5E646E]">
            <th className="py-3 pr-4">Employee</th>
            <th className="py-3 px-3">Department</th>
            <th className="py-3 px-3">Role</th>
            <th className="py-3 px-3">Phone</th>
            <th className="py-3 px-3">Status</th>
            <th className="py-3 pl-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2DDD4] text-sm">
          {employees.map((emp) => (
            <tr key={emp._id} className="hover:bg-[#F7F6F3]/80 transition-colors">
              <td className="py-3.5 pr-4">
                <div className="flex items-center gap-3 min-w-[200px]">
                  <Avatar src={emp.avatarUrl} name={emp.name} size="md" />
                  <div className="min-w-0">
                    <p className="font-medium text-[#1C1F24] truncate">{emp.name}</p>
                    <p className="text-xs text-[#5E646E] truncate">{emp.email}</p>
                  </div>
                </div>
              </td>
              <td className="py-3.5 px-3 text-sm text-[#1C1F24] whitespace-nowrap">
                {emp.department}
                {emp.jobTitle && (
                  <p className="text-xs text-[#5E646E] truncate max-w-[180px]">{emp.jobTitle}</p>
                )}
              </td>
              <td className="py-3.5 px-3 text-xs font-medium text-[#4B515A] capitalize whitespace-nowrap">
                {emp.role}
              </td>
              <td className="py-3.5 px-3 font-mono text-xs text-[#5E646E] tabular-nums whitespace-nowrap">
                {emp.phone || '—'}
              </td>
              <td className="py-3.5 px-3 text-xs font-medium whitespace-nowrap">
                <span className={emp.active ? 'text-[#166534]' : 'text-[#991B1B]'}>
                  {emp.active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-2">
                  <button
                    onClick={() => onEdit(emp)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1F3A52] border border-[#E2DDD4] rounded hover:bg-[#F7F6F3] transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    disabled={emp._id === currentUserId}
                    onClick={() => onToggleStatus(emp)}
                    title={emp._id === currentUserId ? 'Cannot deactivate own account' : undefined}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      emp.active
                        ? 'text-[#991B1B] border-[#FECACA] hover:bg-[#FEF2F2]'
                        : 'text-[#166534] border-[#BBF7D0] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {emp.active ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                    <span>{emp.active ? 'Deactivate' : 'Activate'}</span>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
