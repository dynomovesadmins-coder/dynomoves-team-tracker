import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadRecoveryCodesDoc } from '../lib/docExport';
import type { User } from '../types';

interface ForcePasswordChangeModalProps {
  user: User;
  onUpdated: (user: User) => void;
}

export const ForcePasswordChangeModal: React.FC<ForcePasswordChangeModalProps> = ({
  user,
  onUpdated,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      });
      onUpdated(res.user);
    } catch (err: any) {
      setError(err.message || 'Could not update password');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base">Set Your New Password</h2>
            <p className="text-xs text-ink-3">Hi {user.name}, your password was reset by an Admin.</p>
          </div>
        </div>

        <p className="text-xs text-ink-2 mt-2 mb-4 leading-relaxed">
          For your security, please choose a new private password before entering the workspace.
        </p>

        {error && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/25 text-rose-500 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={8}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full pl-9 pr-10 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">Confirm New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {saving ? 'Updating...' : 'Save New Password & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface RecoveryCodesModalProps {
  codes: string[];
  user?: User;
  title?: string;
  subtitle?: string;
  onClose: () => void;
}

export const RecoveryCodesModal: React.FC<RecoveryCodesModalProps> = ({
  codes,
  user,
  title = 'Save Your Emergency Recovery Codes',
  subtitle = 'Each code can be used once to recover your account if you ever forget your password. They will not be shown again.',
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(codes.join('\n')).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleDownload() {
    const content = [
      'DynoMoves Team Tracker — Emergency Recovery Codes',
      `Generated: ${new Date().toISOString()}`,
      '',
      'Store these codes in a safe place. Each code works once:',
      ...codes,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dynomoves-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <h2 className="font-bold text-base">{title}</h2>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed mb-4">{subtitle}</p>

        <div className="grid grid-cols-2 gap-2 p-3.5 rounded-xl surface-subtle border border-hairline font-mono-num text-xs font-semibold">
          {codes.map((c) => (
            <div key={c} className="px-2.5 py-2 rounded-lg surface-card text-center select-all">
              {c}
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="py-2 px-2.5 rounded-xl surface-subtle hover-surface text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-indigo-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadRecoveryCodesDoc({
                userName: user?.name || 'DynoMoves Admin',
                phone: user?.phone || '',
                codes,
              })
            }
            className="py-2 px-2.5 rounded-xl bg-indigo-500/14 hover:bg-indigo-500/22 text-indigo-600 dark:text-indigo-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> Save .doc
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="py-2 px-2.5 rounded-xl surface-subtle hover-surface text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Save .txt
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" /> I’ve Saved These Codes Safely
        </button>
      </div>
    </div>
  );
};
