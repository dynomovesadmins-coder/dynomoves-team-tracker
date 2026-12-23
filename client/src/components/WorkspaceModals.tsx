import React, { useEffect, useState } from 'react';
import {
  Hash,
  KeyRound,
  Lock,
  MessageSquarePlus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Channel, PresenceStatus, User } from '../types';
import { apiRequest } from '../lib/api';
import { Avatar } from './Avatar';

interface CreateChannelModalProps {
  open: boolean;
  users: User[];
  currentUser: User;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    description: string;
    type: 'public' | 'private';
    memberIds: string[];
  }) => Promise<void>;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  open,
  users,
  currentUser,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'public' | 'private'>('public');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onCreate({ name, description, type, memberIds: selectedIds });
      setName('');
      setDescription('');
      setType('public');
      setSelectedIds([]);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not create channel');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-base">Create a Channel</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-500/12 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">Channel Name</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">
                {type === 'private' ? <Lock className="w-3.5 h-3.5" /> : <Hash className="w-3.5 h-3.5" />}
              </span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. fleet-launches"
                className="w-full pl-8 pr-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this channel about?"
              className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType('public')}
              className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                type === 'public'
                  ? 'bg-indigo-500/12 border-indigo-500/40'
                  : 'surface-subtle border-hairline'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Hash className="w-3.5 h-3.5" /> Public
              </div>
              <div className="text-[11px] text-ink-3 mt-0.5">Everyone in DynoMoves</div>
            </button>
            <button
              type="button"
              onClick={() => setType('private')}
              className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                type === 'private'
                  ? 'bg-indigo-500/12 border-indigo-500/40'
                  : 'surface-subtle border-hairline'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Lock className="w-3.5 h-3.5" /> Private
              </div>
              <div className="text-[11px] text-ink-3 mt-0.5">Selected teammates only</div>
            </button>
          </div>

          {type === 'private' && (
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1.5">Invite Teammates</label>
              <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl surface-subtle">
                {users
                  .filter((u) => u.id !== currentUser.id)
                  .map((u) => {
                    const checked = selectedIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover-surface cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                            )
                          }
                          className="accent-indigo-600"
                        />
                        <Avatar user={u} size="xs" />
                        <span className="font-medium">{u.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl surface-subtle text-xs font-medium text-ink-2 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              {busy ? 'Creating...' : 'Create Channel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface EditChannelModalProps {
  channel: Channel | null;
  users: User[];
  currentUser: User;
  onClose: () => void;
  onSave: (
    channelId: string,
    payload: {
      name: string;
      description: string;
      type: 'public' | 'private';
      memberIds: string[];
    }
  ) => Promise<void>;
  onDelete: (channelId: string) => Promise<void>;
}

export const EditChannelModal: React.FC<EditChannelModalProps> = ({
  channel,
  users,
  currentUser,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'public' | 'private'>('public');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!channel) return;
    setName(channel.name);
    setDescription(channel.description || '');
    setType(channel.type === 'private' ? 'private' : 'public');
    setSelectedIds(channel.memberIds.filter((id) => id !== currentUser.id));
    setError('');
  }, [channel, currentUser.id]);

  if (!channel) return null;

  const isGeneral = channel.id === 'ch-general';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!channel) return;
    setError('');
    setBusy(true);
    try {
      await onSave(channel.id, { name, description, type, memberIds: selectedIds });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not update channel');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!channel || isGeneral) return;
    setBusy(true);
    setError('');
    try {
      await onDelete(channel.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not delete channel');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-indigo-500" />
            <h2 className="font-bold text-base">Edit #{channel.displayName}</h2>
          </div>
          <button
            onClick={onClose}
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">Channel Name</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3">
                {type === 'private' ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Hash className="w-3.5 h-3.5" />
                )}
              </span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this channel about?"
              className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
            />
          </div>

          {!isGeneral && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('public')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  type === 'public'
                    ? 'bg-indigo-500/12 border-indigo-500/40'
                    : 'surface-subtle border-hairline'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Hash className="w-3.5 h-3.5" /> Public
                </div>
                <div className="text-[11px] text-ink-3 mt-0.5">Everyone in DynoMoves</div>
              </button>
              <button
                type="button"
                onClick={() => setType('private')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                  type === 'private'
                    ? 'bg-indigo-500/12 border-indigo-500/40'
                    : 'surface-subtle border-hairline'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Lock className="w-3.5 h-3.5" /> Private
                </div>
                <div className="text-[11px] text-ink-3 mt-0.5">Selected teammates only</div>
              </button>
            </div>
          )}

          {type === 'private' && !isGeneral && (
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1.5">Channel Members</label>
              <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl surface-subtle">
                {users
                  .filter((u) => u.id !== currentUser.id)
                  .map((u) => {
                    const checked = selectedIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover-surface cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                            )
                          }
                          className="accent-indigo-600"
                        />
                        <Avatar user={u} size="xs" />
                        <span className="font-medium">{u.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-hairline">
            {!isGeneral ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="px-3 py-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl surface-subtle text-xs font-medium text-ink-2 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Saving...' : 'Save Channel'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface NewDmModalProps {
  open: boolean;
  users: User[];
  currentUser: User;
  onClose: () => void;
  onSelectUser: (userId: string) => void;
}

export const NewDmModal: React.FC<NewDmModalProps> = ({
  open,
  users,
  currentUser,
  onClose,
  onSelectUser,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl surface-card shadow-2xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-indigo-500" />
            <h2 className="font-bold text-sm">Start Direct Message</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {users
            .filter((u) => u.id !== currentUser.id)
            .map((u) => (
              <button
                key={u.id}
                onClick={() => {
                  onSelectUser(u.id);
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-xl hover-surface flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar user={u} size="sm" showPresence />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{u.name}</div>
                    <div className="text-[11px] text-ink-3 truncate">{u.title}</div>
                  </div>
                </div>
                <span className="text-[11px] text-indigo-500 font-medium">Chat →</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};

interface StatusModalProps {
  open: boolean;
  user: User;
  onClose: () => void;
  onSave: (payload: {
    presence: PresenceStatus;
    statusEmoji: string;
    statusText: string;
    title: string;
  }) => Promise<void>;
  onGeneratedRecoveryCodes: (codes: string[]) => void;
  onPasswordChanged: (user: User) => void;
}

const STATUS_PRESETS = [
  { emoji: '🚀', text: 'On active tasks' },
  { emoji: '🎧', text: 'In deep focus' },
  { emoji: '📅', text: 'In a meeting' },
  { emoji: '🚗', text: 'On the field' },
  { emoji: '☕', text: 'On a break' },
];

export const StatusModal: React.FC<StatusModalProps> = ({
  open,
  user,
  onClose,
  onSave,
  onGeneratedRecoveryCodes,
  onPasswordChanged,
}) => {
  const [tab, setTab] = useState<'profile' | 'security'>('profile');
  const [presence, setPresence] = useState<PresenceStatus>(user.presence);
  const [statusEmoji, setStatusEmoji] = useState(user.statusEmoji);
  const [statusText, setStatusText] = useState(user.statusText);
  const [title, setTitle] = useState(user.title);
  const [saving, setSaving] = useState(false);

  // Security tab state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secError, setSecError] = useState('');
  const [secSuccess, setSecSuccess] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [codesInfo, setCodesInfo] = useState<{ total: number; remaining: number } | null>(null);

  useEffect(() => {
    if (open && tab === 'security' && user.role === 'Admin') {
      apiRequest<{ total: number; remaining: number }>('/api/users/me/recovery-codes')
        .then(setCodesInfo)
        .catch(() => {});
    }
  }, [open, tab, user.role]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({ presence, statusEmoji, statusText, title });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSecError('');
    setSecSuccess('');
    if (newPassword.length < 8) {
      setSecError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecError('New passwords do not match.');
      return;
    }
    setSecBusy(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onPasswordChanged(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecSuccess('Password updated successfully.');
    } catch (err: any) {
      setSecError(err.message || 'Could not update password');
    } finally {
      setSecBusy(false);
    }
  }

  async function handleGenerateCodes() {
    setSecBusy(true);
    setSecError('');
    try {
      const res = await apiRequest<{ codes: string[] }>('/api/users/me/recovery-codes/regenerate', {
        method: 'POST',
      });
      onClose();
      onGeneratedRecoveryCodes(res.codes);
    } catch (err: any) {
      setSecError(err.message || 'Could not generate recovery codes');
    } finally {
      setSecBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl surface-card shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {tab === 'profile' ? (
              <Sparkles className="w-4 h-4 text-indigo-500" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-indigo-500" />
            )}
            <h2 className="font-bold text-base">
              {tab === 'profile' ? 'Profile & Status' : 'Password & Recovery'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle mb-4">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'profile' ? 'surface-card shadow-xs text-ink' : 'text-ink-2'
            }`}
          >
            Profile & Status
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'security' ? 'surface-card shadow-xs text-ink' : 'text-ink-2'
            }`}
          >
            Password & Recovery
          </button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1.5">Availability</label>
              <div className="grid grid-cols-3 gap-2">
                {(['online', 'busy', 'away'] as PresenceStatus[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPresence(p)}
                    className={`py-2 rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                      presence === p
                        ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-500 dark:text-indigo-300'
                        : 'surface-subtle border-hairline text-ink-2'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                value={statusEmoji}
                onChange={(e) => setStatusEmoji(e.target.value)}
                placeholder="🚀"
                className="w-14 text-center py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none"
              />
              <input
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                placeholder="What’s your status?"
                className="flex-1 px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_PRESETS.map((p) => (
                <button
                  key={p.text}
                  type="button"
                  onClick={() => {
                    setStatusEmoji(p.emoji);
                    setStatusText(p.text);
                  }}
                  className="px-2.5 py-1 rounded-lg surface-subtle hover-surface text-[11px] text-ink-2 cursor-pointer"
                >
                  {p.emoji} {p.text}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-2 mb-1">Role / Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl surface-subtle text-xs font-medium text-ink-2 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Status'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            {secError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/12 text-rose-500 text-xs font-medium">
                {secError}
              </div>
            )}
            {secSuccess && (
              <div className="px-3 py-2 rounded-xl bg-indigo-500/12 text-indigo-500 text-xs font-medium">
                {secSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="text-xs font-semibold text-ink">Change Password</div>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
              />
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={secBusy}
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </form>

            {user.role === 'Admin' && (
              <div className="pt-4 border-t border-hairline space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                    Admin Emergency Recovery Codes
                  </div>
                  {codesInfo && (
                    <span className="font-mono-num text-[11px] text-ink-3">
                      {codesInfo.remaining}/{codesInfo.total} unused
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink-3 leading-relaxed">
                  Generate one-time recovery codes so you can recover the Admin account even if locked out.
                  Generating new codes invalidates any previous ones.
                </p>
                <button
                  type="button"
                  disabled={secBusy}
                  onClick={handleGenerateCodes}
                  className="w-full py-2 rounded-xl surface-subtle hover-surface border border-hairline text-xs font-semibold cursor-pointer"
                >
                  Generate 6 New Recovery Codes
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
