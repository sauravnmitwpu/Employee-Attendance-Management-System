import React, { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { User, api } from '../api.ts';

interface EmployeeModalProps {
  isOpen: boolean;
  editingEmployee: User | null;
  onClose: () => void;
  onSaved: () => void;
}

export const EmployeeModal: React.FC<EmployeeModalProps> = ({
  isOpen,
  editingEmployee,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [jobTitle, setJobTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'admin' | 'employee'>('employee');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(editingEmployee?.name || '');
      setEmail(editingEmployee?.email || '');
      setDepartment(editingEmployee?.department || 'Engineering');
      setJobTitle(editingEmployee?.jobTitle || '');
      setPhone(editingEmployee?.phone || '');
      setRole(editingEmployee?.role || 'employee');
      setPassword('');
      setError('');
    }
  }, [isOpen, editingEmployee]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (editingEmployee) {
        await api.updateEmployee(editingEmployee._id, {
          name,
          email,
          department,
          jobTitle,
          phone,
          role,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
      } else {
        await api.createEmployee({
          name,
          email,
          department,
          jobTitle,
          phone,
          role,
          password,
        });
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save employee record.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/40">
      <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
            {editingEmployee ? 'Edit Employee Profile' : 'Add Employee Account'}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Work email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              >
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Analytics">Analytics</option>
                <option value="Operations">Operations</option>
                <option value="Finance">Finance</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Access role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              >
                <option value="employee">Employee</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Job title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g., Systems Analyst"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E646E] mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5E646E] mb-1">
              {editingEmployee ? 'Reset password (optional, min 6 chars)' : 'Temporary password (min 6 chars)'}
            </label>
            <input
              type="password"
              required={!editingEmployee}
              minLength={editingEmployee ? undefined : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingEmployee ? 'Leave blank to keep existing password' : 'Enter initial password'}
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
              <span>{editingEmployee ? 'Save Changes' : 'Create Account'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
