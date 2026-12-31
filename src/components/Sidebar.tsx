import React from 'react';
import {
  LayoutDashboard,
  Clock,
  Users,
  CalendarDays,
  FileBarChart2,
  MessageSquareText,
  BookOpen,
  X,
} from 'lucide-react';
import { User } from '../api.ts';

export type NavTab = 'dashboard' | 'attendance' | 'employees' | 'leaves' | 'reports' | 'copilot';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onOpenProjectShowcase: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  user,
  isOpen,
  onClose,
  onOpenProjectShowcase,
}) => {
  const isAdmin = user.role === 'admin';

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'attendance', label: 'Attendance', icon: <Clock className="w-4 h-4" /> },
    { id: 'leaves', label: 'Leave Requests', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'employees', label: 'Directory', icon: <Users className="w-4 h-4" />, adminOnly: true },
    { id: 'reports', label: 'Reports', icon: <FileBarChart2 className="w-4 h-4" />, adminOnly: true },
    { id: 'copilot', label: 'AI Copilot', icon: <MessageSquareText className="w-4 h-4" />, adminOnly: true },
  ];

  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);

  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-[#1C1F24]/25 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#EFECE6] border-r border-[#E2DDD4] flex flex-col transition-transform duration-200 ease-out shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Wordmark */}
        <div className="h-16 px-5 border-b border-[#E2DDD4] flex items-center justify-between">
          <button
            onClick={() => handleSelect('dashboard')}
            className="text-left whitespace-nowrap shrink-0"
          >
            <span className="font-serif-display text-xl font-semibold text-[#1C1F24] tracking-tight">
              Chronicle
            </span>
          </button>
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-md text-[#5E646E] hover:text-[#1C1F24]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#FFFFFF] text-[#1F3A52] border border-[#E2DDD4]'
                    : 'text-[#4B515A] hover:text-[#1C1F24] hover:bg-[#E7E3DC]/70 border border-transparent'
                }`}
              >
                <span className={active ? 'text-[#1F3A52]' : 'text-[#5E646E]'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet academic footer */}
        <div className="p-4 border-t border-[#E2DDD4] space-y-3">
          <button
            onClick={() => {
              onClose();
              onOpenProjectShowcase();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[#1F3A52] hover:bg-[#E7E3DC]/80 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Capstone &amp; Stack Guide</span>
          </button>
          <div className="px-3 text-xs text-[#5E646E] leading-relaxed">
            <p className="font-medium text-[#1C1F24]">
              {isAdmin ? 'Administrator' : 'Employee'} workspace
            </p>
            <p className="mt-0.5">{user.department}</p>
          </div>
        </div>
      </aside>
    </>
  );
};
