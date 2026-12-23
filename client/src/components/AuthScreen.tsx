import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquare,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { apiRequest, setStoredToken } from '../lib/api';
import type { User } from '../types';

interface AuthScreenProps {
  onAuthenticated: (user: User, token: string, initialRecoveryCodes?: string[] | null) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  isDark,
  onToggleTheme,
}) => {
  const [initialized, setInitialized] = useState<boolean>(true);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [forgotTab, setForgotTab] = useState<'request' | 'code'>('request');

  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    apiRequest<{ initialized: boolean }>('/api/auth/status')
      .then((res) => {
        setInitialized(res.initialized);
        if (!res.initialized) {
          setMode('register');
        }
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        if (forgotTab === 'request') {
          const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ phone }),
          });
          setInfoMsg(res.message);
        } else {
          const data = await apiRequest<{ token: string; user: User }>(
            '/api/auth/recover-with-code',
            {
              method: 'POST',
              body: JSON.stringify({ phone, recoveryCode, newPassword }),
            }
          );
          setStoredToken(data.token);
          onAuthenticated(data.user, data.token, null);
        }
        return;
      }

      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { phone, password }
          : { name, phone, password, title: title.trim() || undefined };

      const data = await apiRequest<{
        token: string;
        user: User;
        initialRecoveryCodes?: string[] | null;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setStoredToken(data.token);
      onAuthenticated(data.user, data.token, data.initialRecoveryCodes || null);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen surface-canvas text-ink flex flex-col lg:flex-row relative overflow-hidden">
      {/* Ambient DynoMoves glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-[#59B347]/15 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-[#F0E113]/12 blur-[120px]" />

      {/* Theme toggle */}
      <button
        onClick={onToggleTheme}
        className="absolute top-5 right-5 z-20 p-2.5 rounded-xl surface-card hover-surface text-ink-2 transition-colors cursor-pointer"
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] flex-col justify-between p-12 xl:p-16 border-r border-hairline surface-sidebar relative">
        <div>
          <div className="inline-flex flex-col gap-1.5">
            <img
              src="/logo.png"
              alt="DynoMoves"
              className="h-9 w-auto object-contain object-left drop-shadow-xs"
            />
            <div className="text-xs text-ink-3 font-medium">Team Tracker & Internal Workspace</div>
          </div>

          <div className="mt-14 max-w-lg">
            <h1 className="text-4xl xl:text-[42px] font-bold tracking-tight leading-[1.12]">
              One workspace for the entire DynoMoves team.
            </h1>
            <p className="mt-4 text-ink-2 text-[15px] leading-relaxed">
              Coordinate across channels and direct messages, manage tasks on your sprint board,
              track daily attendance and check-ins, and log work hours in real time.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-3.5 max-w-lg">
            {[
              {
                icon: MessageSquare,
                title: 'Channels, DMs, Threads & File Sharing',
                desc: 'Real-time messaging with threaded replies, reactions, pinned updates, and attachments.',
              },
              {
                icon: CheckCircle2,
                title: 'Team Task & Sprint Board',
                desc: 'Assign priorities, move tasks across stages, and notify channels automatically.',
              },
              {
                icon: Clock,
                title: 'Attendance, Check-ins & Time Tracking',
                desc: 'Clock in/out, publish daily standups, and track billable hours and team workload.',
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
          <span>© {new Date().getFullYear()} DynoMoves</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" /> Secured Workspace
          </span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative z-10">
        <div className="w-full max-w-[420px]">
          {/* Mobile logo */}
          <div className="flex lg:hidden flex-col gap-1 mb-8">
            <img
              src="/logo.png"
              alt="DynoMoves"
              className="h-8 w-auto object-contain object-left"
            />
            <div className="text-xs text-ink-3">Team Tracker & Internal Workspace</div>
          </div>

          <div className="surface-card rounded-2xl p-7 shadow-xl shadow-black/5 dark:shadow-black/30">
            {mode !== 'forgot' ? (
              <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfoMsg('');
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
                    setInfoMsg('');
                  }}
                  className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'surface-card shadow-xs text-ink'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {initialized ? 'Create Account' : 'Admin Setup'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setInfoMsg('');
                }}
                className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-ink-2 hover:text-ink cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            )}

            <div className="mb-5">
              <h2 className="text-xl font-bold tracking-tight">
                {mode === 'login'
                  ? 'Sign in to DynoMoves'
                  : mode === 'forgot'
                  ? 'Reset your password'
                  : initialized
                  ? 'Create your account'
                  : 'Set up Workspace Admin'}
              </h2>
              <p className="text-xs text-ink-2 mt-1">
                {mode === 'login'
                  ? 'Enter your registered phone number and password.'
                  : mode === 'forgot'
                  ? 'Notify your Workspace Admin for a temporary password, or use an emergency recovery code.'
                  : initialized
                  ? 'Register with your phone number to join the DynoMoves workspace.'
                  : 'Create the first administrator account for your DynoMoves workspace.'}
              </p>
            </div>

            {mode === 'forgot' && (
              <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setForgotTab('request');
                    setError('');
                    setInfoMsg('');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    forgotTab === 'request'
                      ? 'surface-card shadow-xs text-ink'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  Ask Admin to Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotTab('code');
                    setError('');
                    setInfoMsg('');
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    forgotTab === 'code'
                      ? 'surface-card shadow-xs text-ink'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  Use Recovery Code
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-500 dark:text-rose-400 text-xs font-medium">
                {error}
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-300 text-xs font-medium leading-relaxed">
                {infoMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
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
                        minLength={2}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1.5">
                      Role / Title <span className="text-ink-3 font-normal">(optional)</span>
                    </label>
                    <div className="relative">
                      <Briefcase className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Operations Lead"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-ink-2">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError('');
                          setInfoMsg('');
                        }}
                        className="text-xs font-medium text-indigo-500 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'register' ? 8 : 1}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'
                      }
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'forgot' && forgotTab === 'code' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1.5">
                      Emergency Recovery Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value)}
                        placeholder="DYN-XXXX-XXXX"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm font-mono-num uppercase outline-none focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-2 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'forgot'
                  ? forgotTab === 'request'
                    ? 'Notify Workspace Admin'
                    : 'Reset Password & Sign In'
                  : initialized
                  ? 'Create Account'
                  : 'Create Admin Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
