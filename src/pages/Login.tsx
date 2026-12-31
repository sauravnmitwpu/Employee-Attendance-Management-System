import React, { useState } from 'react';
import { Loader2, BookOpen, ArrowRight } from 'lucide-react';
import { User, api } from '../api.ts';

interface LoginProps {
  onLoginSuccess: (user: User) => void;
  onOpenProjectShowcase: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onOpenProjectShowcase }) => {
  const [email, setEmail] = useState('admin@company.com');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Sign-in failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const applyDemo = (demoEmail: string, demoPw: string) => {
    setEmail(demoEmail);
    setPassword(demoPw);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] grid grid-cols-1 lg:grid-cols-12">
      {/* Left editorial architectural panel */}
      <div className="hidden lg:flex lg:col-span-7 relative bg-[#1F3A52] overflow-hidden flex-col justify-between p-12 text-white">
        {!imgFailed && (
          <img
            src="/src/assets/images/login_editorial_campus_1798687203747.jpg"
            alt="Warm limestone research pavilion interior"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#132536]/92 via-[#1F3A52]/65 to-[#132536]/55" />

        <div className="relative z-10 flex items-center justify-between">
          <span className="font-serif-display text-2xl font-semibold tracking-tight">Chronicle</span>
          <button
            onClick={onOpenProjectShowcase}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white underline underline-offset-4 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>View Stack &amp; Architecture</span>
          </button>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-medium text-white/75 tracking-wide">
            MERN Stack · Mongoose ODM · Gemini AI · Docker &amp; Cloud
          </p>
          <h1 className="mt-3 font-serif-display text-4xl xl:text-5xl font-semibold leading-[1.12] text-balance">
            Thoughtful workforce attendance and leave governance.
          </h1>
          <p className="mt-4 text-sm text-white/85 leading-relaxed max-w-lg">
            Server-verified timekeeping, real MongoDB schemas with atomic duplicate prevention, AI-assisted leave and executive reporting, and reproducible container deployments.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-white/75 border-t border-white/20 pt-5">
          <span>Role-based JWT auth</span>
          <span aria-hidden="true">·</span>
          <span>Live anomaly briefings</span>
          <span aria-hidden="true">·</span>
          <span>Formula-safe CSV exports</span>
        </div>
      </div>

      {/* Right clean warm-slate login form */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14">
        <div className="w-full max-w-sm mx-auto space-y-8">
          <div className="lg:hidden flex items-center justify-between">
            <span className="font-serif-display text-2xl font-semibold text-[#1C1F24]">Chronicle</span>
            <button
              onClick={onOpenProjectShowcase}
              className="text-xs font-medium text-[#1F3A52] underline underline-offset-4"
            >
              Architecture
            </button>
          </div>

          <div>
            <h2 className="font-serif-display text-3xl font-semibold text-[#1C1F24]">Sign in</h2>
            <p className="mt-1.5 text-sm text-[#5E646E]">
              Enter your workspace credentials to access your dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#5E646E] mb-1.5">
                Work email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98] focus:border-[#1F3A52]"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#5E646E] mb-1.5">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E2DDD4] rounded-md text-[#1C1F24] placeholder:text-[#8A8F98] focus:border-[#1F3A52]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1F3A52] hover:bg-[#172C3F] disabled:opacity-60 rounded-md transition-colors"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Continue to Workspace</span>}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Clean evaluator quick-fill controls */}
          <div className="pt-6 border-t border-[#E2DDD4]">
            <p className="text-xs font-medium text-[#5E646E] mb-2.5">Demo evaluator accounts</p>
            <div className="space-y-2">
              {[
                { label: 'Administrator', sub: 'admin@company.com', pw: 'admin123' },
                { label: 'Employee · Sarah Jenkins', sub: 'sarah@company.com', pw: 'emp123' },
                { label: 'Employee · Alex Rivera', sub: 'alex@company.com', pw: 'emp123' },
              ].map((acct) => (
                <button
                  key={acct.sub}
                  type="button"
                  onClick={() => applyDemo(acct.sub, acct.pw)}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-left bg-[#FFFFFF] border border-[#E2DDD4] rounded-md hover:border-[#1F3A52]/50 transition-colors"
                >
                  <span className="text-xs font-medium text-[#1C1F24]">{acct.label}</span>
                  <span className="font-mono text-[11px] text-[#5E646E]">{acct.sub}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
