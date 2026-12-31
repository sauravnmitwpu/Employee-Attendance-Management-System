import React, { useEffect, useState } from 'react';
import { Plus, Search, Loader2 } from 'lucide-react';
import { User, api } from '../api.ts';
import { EmployeeTable } from '../components/EmployeeTable.tsx';
import { EmployeeModal } from '../components/EmployeeModal.tsx';

interface EmployeesProps {
  currentUser: User;
}

export const Employees: React.FC<EmployeesProps> = ({ currentUser }) => {
  const [employees, setEmployees] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const res = await api.getEmployees({
        search: search.trim() || undefined,
        department: department !== 'all' ? department : undefined,
      });
      setEmployees(res.employees);
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Failed to load directory.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadEmployees, 180);
    return () => clearTimeout(t);
  }, [search, department]);

  const handleToggleStatus = async (emp: User) => {
    setToast(null);
    try {
      await api.toggleEmployeeStatus(emp._id, !emp.active);
      setToast({
        type: 'ok',
        text: `${emp.name} has been ${emp.active ? 'deactivated' : 'reactivated'}.`,
      });
      await loadEmployees();
    } catch (err: any) {
      setToast({ type: 'err', text: err.message || 'Status update failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">
            Employee Directory
          </h1>
          <p className="mt-1 text-sm text-[#5E646E]">
            Manage user accounts, departmental assignments, and access privileges.
          </p>
        </div>

        <button
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Employee</span>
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

      <div className="editorial-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or title..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98]"
          />
        </div>

        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="px-3 py-1.5 text-xs bg-[#F7F6F3] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
        >
          <option value="all">All departments</option>
          <option value="Engineering">Engineering</option>
          <option value="Design">Design</option>
          <option value="Analytics">Analytics</option>
          <option value="Operations">Operations</option>
          <option value="Finance">Finance</option>
        </select>

        <span className="ml-auto text-xs font-mono text-[#5E646E] tabular-nums">
          {employees.length} account{employees.length === 1 ? '' : 's'}
        </span>
      </div>

      <section className="editorial-card px-5 py-2">
        {loading ? (
          <div className="py-12 flex items-center justify-center text-[#5E646E] gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading directory...</span>
          </div>
        ) : (
          <EmployeeTable
            employees={employees}
            currentUserId={currentUser._id}
            onEdit={(emp) => {
              setEditing(emp);
              setModalOpen(true);
            }}
            onToggleStatus={handleToggleStatus}
          />
        )}
      </section>

      <EmployeeModal
        isOpen={modalOpen}
        editingEmployee={editing}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setToast({
            type: 'ok',
            text: editing ? 'Employee record updated.' : 'New employee account created.',
          });
          loadEmployees();
        }}
      />
    </div>
  );
};
