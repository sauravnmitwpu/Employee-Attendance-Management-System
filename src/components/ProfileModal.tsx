import React, { useEffect, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { User, api } from '../api.ts';
import { Avatar } from './Avatar.tsx';

interface ProfileModalProps {
  isOpen: boolean;
  user: User;
  onClose: () => void;
  onUserUpdated: (user: User) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  user,
  onClose,
  onUserUpdated,
}) => {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(user.name);
      setPhone(user.phone || '');
      setCurrentPassword('');
      setNewPassword('');
      setNotice(null);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.updateProfile({ name, phone });
      onUserUpdated(res.user);
      setNotice({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message || 'Could not update profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPw(true);
    setNotice(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice({ type: 'ok', text: 'Password updated with bcrypt hashing.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err.message || 'Password change failed.' });
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/40">
      <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar src={user.avatarUrl} name={user.name} size="md" />
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">Account Settings</h3>
              <p className="text-xs text-[#5E646E]">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#5E646E] hover:text-[#1C1F24] hover:bg-[#F7F6F3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {notice && (
            <p
              className={`text-xs rounded-md px-3 py-2 border ${
                notice.type === 'ok'
                  ? 'text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]'
                  : 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
              }`}
            >
              {notice.text}
            </p>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <h4 className="text-sm font-semibold text-[#1C1F24]">Personal details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <label className="block text-xs font-medium text-[#5E646E] mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] rounded-md disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Details</span>
              </button>
            </div>
          </form>

          <form onSubmit={handleChangePassword} className="space-y-3 pt-5 border-t border-[#E2DDD4]">
            <h4 className="text-sm font-semibold text-[#1C1F24]">Change password</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5E646E] mb-1">Current password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E646E] mb-1">New password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={changingPw}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F3A52] border border-[#E2DDD4] hover:bg-[#F7F6F3] rounded-md disabled:opacity-60"
              >
                {changingPw && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
