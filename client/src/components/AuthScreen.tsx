import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  User as UserIcon,
  Briefcase,
  Zap,
} from 'lucide-react';
import { apiRequest, setStoredToken } from '../lib/api';
import type { User } from '../types';

interface DemoAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  avatarColor: string;
  avatarInitials: string;
}

interface AuthScreenProps {
  onAuthenticated: (user: User, token: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  isDark,
  onToggleTheme,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('alex@dynomoves.io');
  const [password, setPassword] = useState('password123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  useEffect(() => {
    apiRequest<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, title: title || 'Team Member' };

      const data = await apiRequest<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setStoredToken(data.token);
      onAuthenticated(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickLogin(accEmail: string) {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: accEmail, password: 'password123' }),
      });
      setStoredToken(data.token);
      onAuthenticated(data.user, data.token);
    } catch (err: any) {
      setError(err.message || 'Quick login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen surface-canvas text-ink flex flex-col lg:flex-row relative overflow-hidden">
      {/* Subtle ambient background glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-indigo-500/12 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-cyan-500/10 blur-[120px]" />

      {/* Top right theme toggle */}
      <button
        onClick={onToggleTheme}
        className="absolute top-5 right-5 z-20 p-2.5 rounded-xl surface-card hover-surface text-ink-2 transition-colors cursor-pointer"
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] flex-col justify-between p-12 xl:p-16 border-r border-hairline surface-sidebar relative">
        <div>
          <div className="inline-flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="font-bold text-lg tracking-tight leading-none">DynoMoves</div>
              <div className="text-xs text-ink-3 mt-0.5">Team Tracker & Real-Time Workspace</div>
            </div>
          </div>

          <div className="mt-14 max-w-lg">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 text-xs font-medium mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              Slack-speed chat meets Linear-grade tracking
            </div>
            <h1 className="text-4xl xl:text-[42px] font-bold tracking-tight leading-[1.12]">
              One live command center for the entire DynoMoves team.
            </h1>
            <p className="mt-4 text-ink-2 text-[15px] leading-relaxed">
              Coordinate in channels and threads, move sprint tasks across your Kanban board,
              post morning check-ins, and track live billable hours — all synced in real time.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-3.5 max-w-lg">
            {[
              {
                icon: MessageSquare,
                title: 'Channels, DMs, Threads & File Sharing',
                desc: 'Real-time Socket.IO messaging with typing indicators, reactions, and pinned posts.',
              },
              {
                icon: CheckCircle2,
                title: 'Live Sprint Task Board',
                desc: 'Assign priorities, move tickets across columns, and auto-broadcast updates to channels.',
              },
              {
                icon: Clock,
                title: 'Attendance, Standups & Time Analytics',
                desc: 'Clock in/out, share daily moods & blockers, and monitor live task timers & workload.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3.5 p-3.5 rounded-2xl surface-card"
              >
                <div className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <item.icon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{item.title}</div>
                  <div className="text-xs text-ink-2 mt-0.5 leading-relaxed">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-ink-3 flex items-center justify-between pt-6 border-t border-hairline">
          <span>DynoMoves Workspace · Local SQLite + Socket.IO</span>
          <span className="font-mono-num">v1.0 · Real-time Ready</span>
        </div>
      </div>

      {/* Right Login / Register Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative z-10">
        <div className="w-full max-w-[440px]">
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="font-bold text-base leading-none">DynoMoves</div>
              <div className="text-xs text-ink-3">Team Tracker</div>
            </div>
          </div>

          <div className="surface-card rounded-2xl p-7 shadow-xl shadow-black/5 dark:shadow-black/30">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'surface-card shadow-xs text-ink'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setEmail('');
                  setPassword('');
                }}
                className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'surface-card shadow-xs text-ink'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mb-5">
              <h2 className="text-xl font-bold tracking-tight">
                {mode === 'login' ? 'Welcome back' : 'Join DynoMoves'}
              </h2>
              <p className="text-xs text-ink-2 mt-1">
                {mode === 'login'
                  ? 'Sign in to access your channels, tasks, and live timer.'
                  : 'Create your teammate profile to start collaborating immediately.'}
              </p>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-500 dark:text-rose-400 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Taylor Kim"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1.5">
                      Role / Title
                    </label>
                    <div className="relative">
                      <Briefcase className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Operations Specialist"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1.5">Work Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@dynomoves.io"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign in to Workspace'
                  : 'Create Workspace Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick Demo Accounts */}
            {demoAccounts.length > 0 && (
              <div className="mt-6 pt-5 border-t border-hairline">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">
                    Instant Demo Sign-In
                  </span>
                  <span className="text-[11px] text-ink-3 font-mono-num">pass: password123</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {demoAccounts.slice(0, 4).map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin(acc.email)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl surface-subtle hover-surface border border-transparent hover:border-hairline transition-all text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
                          style={{ backgroundColor: acc.avatarColor }}
                        >
                          {acc.avatarInitials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{acc.name}</div>
                          <div className="text-[11px] text-ink-3 truncate">{acc.title}</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-indigo-500 dark:text-indigo-400 opacity-80 group-hover:opacity-100 shrink-0 ml-2">
                        Sign in →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
