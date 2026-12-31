import React, { useEffect, useState } from 'react';
import { Menu, LogOut, BookOpen, Volume2, VolumeX, ChevronDown } from 'lucide-react';
import { User } from '../api.ts';
import { Avatar } from './Avatar.tsx';
import { sound } from '../utils/audio.ts';

interface NavbarProps {
  user: User;
  sectionTitle: string;
  onLogout: () => void;
  onSwitchUser: (email: string) => void;
  onToggleSidebar: () => void;
  onOpenProjectShowcase: () => void;
  onOpenProfile: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  sectionTitle,
  onLogout,
  onSwitchUser,
  onToggleSidebar,
  onOpenProjectShowcase,
  onOpenProfile,
}) => {
  const [clock, setClock] = useState(new Date());
  const [muted, setMuted] = useState(!sound.enabled);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleSound = () => {
    sound.enabled = !sound.enabled;
    setMuted(!sound.enabled);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#FFFFFF] border-b border-[#E2DDD4] px-4 sm:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Mobile menu button + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          className="lg:hidden p-2 -ml-2 rounded-md text-[#5E646E] hover:text-[#1C1F24] hover:bg-[#EFECE6] transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-[#5E646E] whitespace-nowrap shrink-0 hidden sm:inline">
            Chronicle
          </span>
          <span className="text-[#CFC8BC] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-[#1C1F24] truncate whitespace-nowrap">
            {sectionTitle}
          </span>
        </div>
      </div>

      {/* Zone 2: Quiet utility controls */}
      <div className="flex items-center gap-4 shrink-0">
        <span className="hidden md:inline font-mono text-xs text-[#5E646E] tabular-nums whitespace-nowrap shrink-0">
          {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>

        <button
          onClick={toggleSound}
          title={muted ? 'Unmute chime' : 'Mute chime'}
          aria-label={muted ? 'Unmute chime' : 'Mute chime'}
          className="p-2 rounded-md text-[#5E646E] hover:text-[#1C1F24] hover:bg-[#EFECE6] transition-colors shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          onClick={onOpenProjectShowcase}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F3A52] border border-[#E2DDD4] rounded-md hover:bg-[#F7F6F3] transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Architecture</span>
        </button>

        {/* Zone 3: User account trigger */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-md hover:bg-[#F7F6F3] transition-colors shrink-0"
          >
            <Avatar src={user.avatarUrl} name={user.name} size="sm" />
            <span className="hidden sm:inline text-sm font-medium text-[#1C1F24] whitespace-nowrap max-w-[140px] truncate">
              {user.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#5E646E]" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-64 bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg shadow-sm z-50 py-1.5">
                <div className="px-3.5 py-2.5 border-b border-[#E2DDD4]">
                  <p className="text-sm font-semibold text-[#1C1F24] truncate">{user.name}</p>
                  <p className="text-xs text-[#5E646E] truncate mt-0.5">
                    {user.role === 'admin' ? 'Administrator' : 'Employee'} · {user.department}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full text-left px-3.5 py-2 text-sm text-[#1C1F24] hover:bg-[#F7F6F3] transition-colors"
                >
                  Profile &amp; Password
                </button>

                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenProjectShowcase();
                  }}
                  className="w-full text-left px-3.5 py-2 text-sm text-[#1C1F24] hover:bg-[#F7F6F3] transition-colors sm:hidden"
                >
                  System Architecture
                </button>

                <div className="border-t border-[#E2DDD4] mt-1 pt-1">
                  <p className="px-3.5 py-1.5 text-xs text-[#5E646E]">Quick demo switch</p>
                  {[
                    { label: 'Dr. Rohan Kulkarni (Admin)', email: 'admin@company.com' },
                    { label: 'Sarah Jenkins (Employee)', email: 'sarah@company.com' },
                    { label: 'Alex Rivera (Employee)', email: 'alex@company.com' },
                  ].map((acct) => (
                    <button
                      key={acct.email}
                      disabled={user.email === acct.email}
                      onClick={() => {
                        setMenuOpen(false);
                        onSwitchUser(acct.email);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs transition-colors ${
                        user.email === acct.email
                          ? 'text-[#9A5B2F] font-medium cursor-default'
                          : 'text-[#1C1F24] hover:bg-[#F7F6F3]'
                      }`}
                    >
                      {acct.label}
                    </button>
                  ))}
                </div>

                <div className="border-t border-[#E2DDD4] mt-1 pt-1">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-[#991B1B] hover:bg-[#FEF2F2] transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
