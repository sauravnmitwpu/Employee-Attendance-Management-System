import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { User, authStorage, api } from './api.ts';
import { Login } from './pages/Login.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Attendance } from './pages/Attendance.tsx';
import { Employees } from './pages/Employees.tsx';
import { Leaves } from './pages/Leaves.tsx';
import { Reports } from './pages/Reports.tsx';
import { Copilot } from './pages/Copilot.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Sidebar, NavTab } from './components/Sidebar.tsx';
import { ProjectShowcaseModal } from './components/ProjectShowcaseModal.tsx';
import { ProfileModal } from './components/ProfileModal.tsx';

const SECTION_TITLES: Record<NavTab, string> = {
  dashboard: 'Overview',
  attendance: 'Attendance Ledger',
  leaves: 'Leave Management',
  employees: 'Directory',
  reports: 'Reports & Briefings',
  copilot: 'AI Copilot',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isShowcaseOpen, setIsShowcaseOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = authStorage.getToken();
      if (!storedToken) {
        setIsInitializing(false);
        return;
      }
      try {
        const currentUser = await api.getMe();
        setUser(currentUser);
      } catch {
        authStorage.clear();
        setUser(null);
      } finally {
        setIsInitializing(false);
      }
    };

    initAuth();

    const handleUnauthorized = () => {
      setUser(null);
      setCurrentTab('dashboard');
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setCurrentTab('dashboard');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setCurrentTab('dashboard');
  };

  const handleSwitchUser = async (email: string) => {
    try {
      setIsInitializing(true);
      const password = email.startsWith('admin') ? 'admin123' : 'emp123';
      const res = await api.login(email, password);
      setUser(res.user);
      if (
        res.user.role !== 'admin' &&
        (currentTab === 'employees' || currentTab === 'reports' || currentTab === 'copilot')
      ) {
        setCurrentTab('dashboard');
      }
    } finally {
      setIsInitializing(false);
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F6F3] text-[#5E646E]">
        <Loader2 className="w-7 h-7 animate-spin text-[#1F3A52] mb-3" />
        <p className="text-xs font-medium">Loading Chronicle workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Login
          onLoginSuccess={handleLoginSuccess}
          onOpenProjectShowcase={() => setIsShowcaseOpen(true)}
        />
        <ProjectShowcaseModal
          isOpen={isShowcaseOpen}
          onClose={() => setIsShowcaseOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#1C1F24] flex">
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        user={user}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenProjectShowcase={() => setIsShowcaseOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Navbar
          user={user}
          sectionTitle={SECTION_TITLES[currentTab]}
          onLogout={handleLogout}
          onSwitchUser={handleSwitchUser}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenProjectShowcase={() => setIsShowcaseOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
        />

        <main className="flex-1 p-5 sm:p-8">
          <div className="max-w-6xl mx-auto">
            {currentTab === 'dashboard' && (
              <Dashboard
                user={user}
                onNavigate={setCurrentTab}
                onOpenProjectShowcase={() => setIsShowcaseOpen(true)}
              />
            )}

            {currentTab === 'attendance' && <Attendance currentUser={user} />}

            {currentTab === 'leaves' && <Leaves currentUser={user} />}

            {currentTab === 'employees' &&
              (user.role === 'admin' ? (
                <Employees currentUser={user} />
              ) : (
                <div className="editorial-card p-12 text-center">
                  <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                    Administrator access required
                  </h3>
                  <p className="text-xs text-[#5E646E] mt-1">
                    Only administrators can manage the employee directory.
                  </p>
                </div>
              ))}

            {currentTab === 'reports' &&
              (user.role === 'admin' ? (
                <Reports currentUser={user} />
              ) : (
                <div className="editorial-card p-12 text-center">
                  <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                    Administrator access required
                  </h3>
                  <p className="text-xs text-[#5E646E] mt-1">
                    Only administrators can access organization-wide reports and exports.
                  </p>
                </div>
              ))}

            {currentTab === 'copilot' &&
              (user.role === 'admin' ? (
                <Copilot />
              ) : (
                <div className="editorial-card p-12 text-center">
                  <h3 className="font-serif-display text-lg font-semibold text-[#1C1F24]">
                    Administrator access required
                  </h3>
                  <p className="text-xs text-[#5E646E] mt-1">
                    The workforce AI copilot is reserved for administrators.
                  </p>
                </div>
              ))}
          </div>
        </main>
      </div>

      <ProjectShowcaseModal
        isOpen={isShowcaseOpen}
        onClose={() => setIsShowcaseOpen(false)}
      />

      <ProfileModal
        isOpen={isProfileOpen}
        user={user}
        onClose={() => setIsProfileOpen(false)}
        onUserUpdated={setUser}
      />
    </div>
  );
}
