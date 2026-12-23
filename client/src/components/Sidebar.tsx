import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hash,
  KanbanSquare,
  Lock,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings2,
  Square,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { Channel, TimeEntry, User, WorkspaceSection } from '../types';
import { Avatar } from './Avatar';
import { formatDurationClock } from '../lib/format';

interface SidebarProps {
  currentUser: User;
  channels: Channel[];
  section: WorkspaceSection;
  openTaskCount: number;
  pendingResetCount: number;
  isClockedIn: boolean;
  runningTimer: TimeEntry | null;
  connected: boolean;
  isDark: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: WorkspaceSection) => void;
  onOpenSearch: () => void;
  onOpenCreateChannel: () => void;
  onOpenEditChannel: (channel: Channel) => void;
  onOpenNewDm: () => void;
  onOpenStatus: () => void;
  onStopTimer: (entryId: string) => void;
  onToggleTheme: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  channels,
  section,
  openTaskCount,
  pendingResetCount,
  isClockedIn,
  runningTimer,
  connected,
  isDark,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onOpenSearch,
  onOpenCreateChannel,
  onOpenEditChannel,
  onOpenNewDm,
  onOpenStatus,
  onStopTimer,
  onToggleTheme,
  onLogout,
}) => {
  const [tick, setTick] = useState(Date.now());

  useEffect(() => {
    if (!runningTimer) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [runningTimer]);

  const regularChannels = channels.filter((c) => c.type !== 'dm');
  const dmChannels = channels.filter((c) => c.type === 'dm');

  const runningSeconds = runningTimer
    ? Math.max(0, Math.floor((tick - new Date(runningTimer.startedAt).getTime()) / 1000))
    : 0;

  function choose(next: WorkspaceSection) {
    onSelectSection(next);
    onCloseMobile();
  }

  const content = (
    <aside className="w-[268px] h-full surface-sidebar border-r border-hairline flex flex-col select-none shrink-0">
      {/* Workspace Brand Header */}
      <div className="h-14 px-4 border-b border-hairline flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.png"
            alt="DynoMoves"
            className="w-8 h-8 rounded-lg object-contain shrink-0"
          />
          <div className="min-w-0">
            <img
              src="/logo.png"
              alt="DynoMoves"
              className="h-4 w-auto object-contain object-left"
            />
            <div className="flex items-center gap-1.5 text-[10px] text-ink-3 mt-0.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connected ? 'bg-[#8DC440]' : 'bg-amber-400'
                }`}
              />
              <span>{connected ? 'Live Sync' : 'Reconnecting...'}</span>
            </div>
          </div>
        </div>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Search Button */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <button
          onClick={onOpenSearch}
          className="w-full px-3 py-2 rounded-xl surface-card hover-surface text-xs text-ink-3 flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" /> Search workspace...
          </span>
          <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded surface-subtle text-ink-2">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Active Live Timer Pill */}
      {runningTimer && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-between gap-2 shrink-0">
          <button
            onClick={() => choose({ type: 'time' })}
            className="min-w-0 text-left cursor-pointer"
          >
            <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Timer
            </div>
            <div className="font-mono-num text-xs font-bold text-ink">
              {formatDurationClock(runningSeconds)}
            </div>
          </button>
          <button
            onClick={() => onStopTimer(runningTimer.id)}
            className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
            title="Stop timer"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        </div>
      )}

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-5">
        {/* Team Tracker Modules */}
        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
            Workspace Tracker
          </div>
          <div className="space-y-0.5">
            <button
              onClick={() => choose({ type: 'tasks' })}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                section.type === 'tasks'
                  ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                  : 'text-ink-2 hover-surface hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <KanbanSquare className="w-4 h-4" /> Task Board
              </span>
              {openTaskCount > 0 && (
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-md surface-subtle text-ink-2">
                  {openTaskCount}
                </span>
              )}
            </button>

            <button
              onClick={() => choose({ type: 'checkins' })}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                section.type === 'checkins'
                  ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                  : 'text-ink-2 hover-surface hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4" /> Check-ins & Attendance
              </span>
              <span
                className={`w-2 h-2 rounded-full ${
                  isClockedIn ? 'bg-emerald-500' : 'bg-slate-400/50'
                }`}
                title={isClockedIn ? 'You are clocked in' : 'Off shift'}
              />
            </button>

            <button
              onClick={() => choose({ type: 'time' })}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                section.type === 'time'
                  ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                  : 'text-ink-2 hover-surface hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Clock className="w-4 h-4" /> Time & Workload
              </span>
            </button>

            <button
              onClick={() => choose({ type: 'team' })}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                section.type === 'team'
                  ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                  : 'text-ink-2 hover-surface hover:text-ink'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" /> Team Directory
              </span>
              {pendingResetCount > 0 && (
                <span
                  className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500 text-white font-bold"
                  title="Pending password reset requests"
                >
                  {pendingResetCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Channels */}
        <div>
          <div className="px-2.5 pb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-3">
              Channels
            </span>
            {currentUser.role === 'Admin' && (
              <button
                onClick={onOpenCreateChannel}
                className="p-1 rounded-md hover-surface text-ink-3 hover:text-ink cursor-pointer"
                title="Create channel (Admin)"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {regularChannels.map((ch) => {
              const active = section.type === 'channel' && section.channelId === ch.id;
              return (
                <div
                  key={ch.id}
                  className={`group flex items-center rounded-xl transition-colors ${
                    active
                      ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                      : ch.unreadCount > 0
                      ? 'text-ink font-semibold hover-surface'
                      : 'text-ink-2 hover-surface hover:text-ink'
                  }`}
                >
                  <button
                    onClick={() => choose({ type: 'channel', channelId: ch.id })}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[13px] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {ch.type === 'private' ? (
                        <Lock className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      ) : (
                        <Hash className="w-3.5 h-3.5 shrink-0 opacity-75" />
                      )}
                      <span className="truncate">{ch.displayName}</span>
                    </span>
                    {ch.unreadCount > 0 && !active && (
                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-600 text-white font-bold shrink-0">
                        {ch.unreadCount}
                      </span>
                    )}
                  </button>
                  {currentUser.role === 'Admin' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditChannel(ch);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 mr-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-ink-3 hover:text-ink transition-opacity cursor-pointer"
                      title={`Edit #${ch.displayName}`}
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Direct Messages */}
        <div>
          <div className="px-2.5 pb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-3">
              Direct Messages
            </span>
            <button
              onClick={onOpenNewDm}
              className="p-1 rounded-md hover-surface text-ink-3 hover:text-ink cursor-pointer"
              title="New direct message"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {dmChannels.map((ch) => {
              const active = section.type === 'channel' && section.channelId === ch.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => choose({ type: 'channel', channelId: ch.id })}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-500/14 text-indigo-600 dark:text-indigo-300 font-semibold'
                      : ch.unreadCount > 0
                      ? 'text-ink font-semibold hover-surface'
                      : 'text-ink-2 hover-surface hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Avatar user={ch.otherUser} size="xs" showPresence />
                    <span className="truncate">{ch.displayName}</span>
                  </span>
                  {ch.unreadCount > 0 && !active && (
                    <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-600 text-white font-bold shrink-0">
                      {ch.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom User Profile Bar */}
      <div className="p-3 border-t border-hairline shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onOpenStatus}
            className="flex items-center gap-2.5 min-w-0 flex-1 p-1.5 rounded-xl hover-surface transition-colors text-left cursor-pointer"
            title="Edit your status & availability"
          >
            <Avatar user={currentUser} size="sm" showPresence />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{currentUser.name}</div>
              <div className="text-[11px] text-ink-3 truncate">
                {currentUser.statusEmoji || '💬'}{' '}
                {currentUser.statusText || currentUser.presence}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onLogout}
              className="p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 text-ink-2 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
          <div className="flex-1 bg-black/50 backdrop-blur-xs" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
};
