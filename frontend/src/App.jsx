import React, { useState, useEffect } from 'react';
import { authStorage, api } from './api.js';
import { Login } from './pages/Login.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Attendance } from './pages/Attendance.jsx';
import { Employees } from './pages/Employees.jsx';
import { Leaves } from './pages/Leaves.jsx';
import { Reports } from './pages/Reports.jsx';
import { Navbar } from './components/Navbar.jsx';
import { Sidebar } from './components/Sidebar.jsx';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(null);
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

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
      } catch (err) {
        console.error('Session expired:', err);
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

  const handleLoginSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    setCurrentTab('dashboard');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setCurrentTab('dashboard');
  };

  const handleSwitchUser = async (email) => {
    try {
      setIsInitializing(true);
      const password = email.startsWith('admin') ? 'admin123' : 'emp123';
      const res = await api.login(email, password);
      setUser(res.user);
      if (res.user.role !== 'admin' && (currentTab === 'employees' || currentTab === 'reports')) {
        setCurrentTab('dashboard');
      }
    } catch (err) {
      console.error('Failed to switch user:', err);
    } finally {
      setIsInitializing(false);
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
        <p className="text-xs font-medium">Initializing WorkPulse Attendance System...</p>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar
        user={user}
        onLogout={handleLogout}
        onSwitchUser={handleSwitchUser}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          user={user}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {currentTab === 'dashboard' && (
              <Dashboard user={user} onNavigate={(tab) => setCurrentTab(tab)} />
            )}
            {currentTab === 'attendance' && (
              <Attendance currentUser={user} />
            )}
            {currentTab === 'employees' && (
              user.role === 'admin' ? (
                <Employees currentUser={user} />
              ) : (
                <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
                  <h3 className="font-bold text-slate-800">Access Restricted</h3>
                  <p className="text-xs text-slate-500 mt-1">Administrator privileges required to view employee directory.</p>
                </div>
              )
            )}
            {currentTab === 'leaves' && (
              <Leaves currentUser={user} />
            )}
            {currentTab === 'reports' && (
              user.role === 'admin' ? (
                <Reports currentUser={user} />
              ) : (
                <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
                  <h3 className="font-bold text-slate-800">Access Restricted</h3>
                  <p className="text-xs text-slate-500 mt-1">Administrator privileges required to access reports.</p>
                </div>
              )
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
