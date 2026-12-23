import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  FileText,
  KanbanSquare,
  KeyRound,
  MessageSquare,
  Phone,
  Plus,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import type { PasswordResetRequest, Task, TimeEntry, User } from '../types';
import { Avatar } from './Avatar';
import { formatDurationHuman, formatTimeShort } from '../lib/format';
import { downloadPasswordResetDoc } from '../lib/docExport';

interface TeamDirectoryViewProps {
  users: User[];
  tasks: Task[];
  timeEntries: TimeEntry[];
  resetRequests: PasswordResetRequest[];
  currentUser: User;
  onStartDm: (userId: string) => void;
  onAddMember: (payload: {
    name: string;
    phone: string;
    password: string;
    title: string;
    role: 'Admin' | 'Lead' | 'Member';
  }) => Promise<void>;
  onUpdateRole: (userId: string, role: 'Admin' | 'Lead' | 'Member') => Promise<void>;
  onAdminResetPassword: (userId: string) => Promise<{ temporaryPassword: string; user: User }>;
}

export const TeamDirectoryView: React.FC<TeamDirectoryViewProps> = ({
  users,
  tasks,
  timeEntries,
  resetRequests,
  currentUser,
  onStartDm,
  onAddMember,
  onUpdateRole,
  onAdminResetPassword,
}) => {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<'Admin' | 'Lead' | 'Member'>('Member');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [issuedReset, setIssuedReset] = useState<{
    user: User;
    temporaryPassword: string;
  } | null>(null);
  const [copiedTemp, setCopiedTemp] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const onlineCount = users.filter((u) => u.presence === 'online').length;
  const isAdmin = currentUser.role === 'Admin';

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onAddMember({
        name: name.trim(),
        phone: phone.trim(),
        password,
        title: title.trim() || 'Team Member',
        role,
      });
      setName('');
      setPhone('');
      setPassword('');
      setTitle('');
      setRole('Member');
      setAddOpen(false);
    } catch (err: any) {
      setError(err.message || 'Could not add member');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetClick(userId: string) {
    setResettingId(userId);
    try {
      const res = await onAdminResetPassword(userId);
      setIssuedReset(res);
      setCopiedTemp(false);
    } finally {
      setResettingId(null);
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas overflow-y-auto">
      <header className="px-6 py-4 border-b border-hairline flex items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-lg font-bold tracking-tight">DynoMoves Team Directory</h1>
          <p className="text-xs text-ink-3 mt-0.5">
            {users.length} {users.length === 1 ? 'member' : 'members'} · {onlineCount} online
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setAddOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" /> Add Member
          </button>
        )}
      </header>

      <div className="p-6 max-w-6xl w-full mx-auto space-y-5">
        {/* Pending Password Reset Requests Banner (Admin only) */}
        {isAdmin && resetRequests.length > 0 && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-3">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" />
              Pending Password Reset Requests ({resetRequests.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {resetRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3 rounded-xl surface-card flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar user={req.user} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {req.user?.name || 'Team Member'}
                      </div>
                      <div className="text-[11px] text-ink-3 font-mono-num">
                        {req.user?.phone} · requested {formatTimeShort(req.createdAt)}
                      </div>
                    </div>
                  </div>
                  <button
                    disabled={resettingId === req.userId}
                    onClick={() => handleResetClick(req.userId)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {resettingId === req.userId ? 'Issuing...' : 'Issue Temp Password'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Members Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {users.map((u) => {
            const openTasks = tasks.filter(
              (t) => t.assigneeId === u.id && t.status !== 'done'
            ).length;
            const totalSecs = timeEntries
              .filter((e) => e.userId === u.id)
              .reduce((acc, e) => acc + e.durationSeconds, 0);

            return (
              <div key={u.id} className="rounded-2xl surface-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar user={u} size="lg" showPresence />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-semibold text-sm truncate">{u.name}</h3>
                          {u.id === currentUser.id && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-500 font-semibold">
                              You
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-2 truncate">{u.title}</p>
                      </div>
                    </div>

                    {isAdmin && u.id !== currentUser.id ? (
                      <select
                        value={u.role}
                        onChange={(e) =>
                          onUpdateRole(u.id, e.target.value as 'Admin' | 'Lead' | 'Member')
                        }
                        className="text-[11px] font-semibold px-2 py-1 rounded-lg surface-subtle border border-hairline text-ink-2 outline-none cursor-pointer"
                      >
                        <option value="Member">Member</option>
                        <option value="Lead">Lead</option>
                        <option value="Admin">Admin</option>
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full surface-subtle text-ink-2">
                        <Shield className="w-2.5 h-2.5" /> {u.role}
                      </span>
                    )}
                  </div>

                  {(u.statusEmoji || u.statusText) && (
                    <div className="mt-3.5 px-3 py-2 rounded-xl surface-subtle text-xs text-ink-2 flex items-center gap-2">
                      <span>{u.statusEmoji || '💬'}</span>
                      <span className="truncate">{u.statusText}</span>
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl surface-subtle">
                      <div className="text-[10px] text-ink-3 flex items-center gap-1">
                        <KanbanSquare className="w-3 h-3" /> Open Tasks
                      </div>
                      <div className="font-mono-num font-bold text-sm mt-0.5">{openTasks}</div>
                    </div>
                    <div className="p-2.5 rounded-xl surface-subtle">
                      <div className="text-[10px] text-ink-3 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Logged Time
                      </div>
                      <div className="font-mono-num font-bold text-sm mt-0.5">
                        {formatDurationHuman(totalSecs)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-hairline flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-3 font-mono-num flex items-center gap-1.5 truncate">
                    <Phone className="w-3 h-3 shrink-0" /> {u.phone}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isAdmin && u.id !== currentUser.id && (
                      <button
                        disabled={resettingId === u.id}
                        onClick={() => handleResetClick(u.id)}
                        className="p-1.5 rounded-xl surface-subtle hover:bg-amber-500/15 hover:text-amber-500 text-ink-2 transition-colors cursor-pointer"
                        title="Issue temporary reset password"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {u.id !== currentUser.id && (
                      <button
                        onClick={() => onStartDm(u.id)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600/12 hover:bg-indigo-600 text-indigo-500 dark:text-indigo-400 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Message
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Admin Add Member Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-500" />
                <h2 className="font-bold text-base">Add Team Member</h2>
              </div>
              <button
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/12 text-rose-500 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Teammate's full name"
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">
                  Initial Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Set a strong password"
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">Title</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Field Manager"
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'Admin' | 'Lead' | 'Member')}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  >
                    <option value="Member">Member</option>
                    <option value="Lead">Lead</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-3.5 py-2 rounded-xl surface-subtle text-xs font-medium text-ink-2 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Adding...' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Temporary Password Issued Modal */}
      {issuedReset && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIssuedReset(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-500" />
                <h2 className="font-bold text-base">Temporary Password Issued</h2>
              </div>
              <button
                onClick={() => setIssuedReset(null)}
                className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-ink-2 leading-relaxed mb-4">
              Share this one-time temporary password with{' '}
              <strong className="text-ink">{issuedReset.user.name}</strong> ({issuedReset.user.phone}).
              They will be forced to set a new private password immediately upon signing in.
            </p>

            <div className="p-3.5 rounded-xl surface-subtle border border-hairline flex items-center justify-between gap-2">
              <span className="font-mono-num text-base font-bold tracking-wider select-all">
                {issuedReset.temporaryPassword}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(issuedReset.temporaryPassword).then(() => {
                    setCopiedTemp(true);
                    window.setTimeout(() => setCopiedTemp(false), 2000);
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedTemp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedTemp ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadPasswordResetDoc({
                    userName: issuedReset.user.name,
                    phone: issuedReset.user.phone,
                    temporaryPassword: issuedReset.temporaryPassword,
                    adminName: currentUser.name,
                  })
                }
                className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-600/20"
              >
                <FileText className="w-3.5 h-3.5" /> Download .doc File
              </button>
              <button
                type="button"
                onClick={() => setIssuedReset(null)}
                className="py-2.5 px-3 rounded-xl surface-subtle hover-surface text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
