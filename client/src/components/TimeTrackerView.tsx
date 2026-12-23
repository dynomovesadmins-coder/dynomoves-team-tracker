import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  DollarSign,
  Download,
  Play,
  Plus,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import type { Task, TimeEntry, User } from '../types';
import { Avatar } from './Avatar';
import { formatDurationClock, formatDurationHuman, formatTimeShort } from '../lib/format';

interface TimeTrackerViewProps {
  currentUser: User;
  users: User[];
  tasks: Task[];
  entries: TimeEntry[];
  onStartTimer: (payload: {
    taskId: string | null;
    description: string;
    billable: boolean;
  }) => Promise<void>;
  onStopTimer: (entryId: string) => Promise<void>;
  onAddManualEntry: (payload: {
    taskId: string | null;
    description: string;
    durationMinutes: number;
    billable: boolean;
  }) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
}

export const TimeTrackerView: React.FC<TimeTrackerViewProps> = ({
  currentUser,
  users,
  tasks,
  entries,
  onStartTimer,
  onStopTimer,
  onAddManualEntry,
  onDeleteEntry,
}) => {
  const [tick, setTick] = useState(Date.now());
  const [taskId, setTaskId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [billable, setBillable] = useState(true);
  const [manualMode, setManualMode] = useState(false);
  const [manualMins, setManualMins] = useState('45');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const myRunningTimer = useMemo(
    () => entries.find((e) => e.userId === currentUser.id && !e.endedAt) || null,
    [entries, currentUser.id]
  );

  const runningSeconds = myRunningTimer
    ? Math.max(0, Math.floor((tick - new Date(myRunningTimer.startedAt).getTime()) / 1000))
    : 0;

  // Analytics metrics
  const stats = useMemo(() => {
    let totalSeconds = 0;
    let billableSeconds = 0;
    const perUser = new Map<string, number>();

    for (const e of entries) {
      const dur = e.endedAt
        ? e.durationSeconds
        : Math.max(0, Math.floor((tick - new Date(e.startedAt).getTime()) / 1000));
      totalSeconds += dur;
      if (e.billable) billableSeconds += dur;
      perUser.set(e.userId, (perUser.get(e.userId) || 0) + dur);
    }

    const activeTimers = entries.filter((e) => !e.endedAt).length;
    const billablePct = totalSeconds ? Math.round((billableSeconds / totalSeconds) * 100) : 0;

    const workload = users
      .map((u) => {
        const secs = perUser.get(u.id) || 0;
        const activeTasks = tasks.filter(
          (t) => t.assigneeId === u.id && t.status !== 'done'
        ).length;
        return { user: u, seconds: secs, activeTasks };
      })
      .sort((a, b) => b.seconds - a.seconds);

    const maxSeconds = Math.max(3600, ...workload.map((w) => w.seconds));

    return { totalSeconds, billableSeconds, billablePct, activeTimers, workload, maxSeconds };
  }, [entries, users, tasks, tick]);

  async function handleStartOrAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (manualMode) {
        await onAddManualEntry({
          taskId: taskId || null,
          description: description.trim() || 'Logged session',
          durationMinutes: Number(manualMins) || 30,
          billable,
        });
        setDescription('');
      } else {
        await onStartTimer({
          taskId: taskId || null,
          description: description.trim(),
          billable,
        });
        setDescription('');
      }
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const header = ['Member', 'Task', 'Description', 'Started', 'Duration (min)', 'Billable'];
    const rows = entries.map((e) => [
      e.user?.name || '',
      e.task?.key || '',
      `"${e.description.replace(/"/g, '""')}"`,
      e.startedAt,
      Math.round(e.durationSeconds / 60),
      e.billable ? 'Yes' : 'No',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynomoves-timesheet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas overflow-y-auto">
      <header className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Time Tracking & Team Workload</h1>
          <p className="text-xs text-ink-3 mt-0.5">
            Run live timers linked to sprint tasks, log hours, and balance capacity across DynoMoves.
          </p>
        </div>

        <button
          onClick={exportCsv}
          className="px-3.5 py-2 rounded-xl surface-card hover-surface text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export Timesheet CSV
        </button>
      </header>

      <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
        {/* Live Timer Control Bar */}
        <div className="rounded-2xl surface-card p-4 shadow-xs">
          {myRunningTimer ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 animate-pulse" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">
                      Timer Running
                    </span>
                    {myRunningTimer.task && (
                      <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-500 dark:text-indigo-400 font-semibold">
                        {myRunningTimer.task.key}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-semibold truncate">{myRunningTimer.description}</div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="font-mono-num text-2xl font-bold text-emerald-500">
                  {formatDurationClock(runningSeconds)}
                </div>
                <button
                  onClick={() => onStopTimer(myRunningTimer.id)}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> Stop & Save
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStartOrAdd} className="flex flex-wrap items-center gap-2.5">
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What are you working on right now?"
                className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
              />

              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="px-3 py-2.5 rounded-xl surface-subtle border border-hairline text-xs outline-none max-w-[220px]"
              >
                <option value="">Link to task (optional)</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.key} — {t.title}
                  </option>
                ))}
              </select>

              {manualMode && (
                <input
                  type="number"
                  min="1"
                  value={manualMins}
                  onChange={(e) => setManualMins(e.target.value)}
                  className="w-24 px-3 py-2.5 rounded-xl surface-subtle border border-hairline text-xs font-mono-num outline-none"
                  placeholder="Mins"
                  title="Duration in minutes"
                />
              )}

              <button
                type="button"
                onClick={() => setBillable((b) => !b)}
                className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  billable
                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'surface-subtle border-hairline text-ink-3'
                }`}
                title={billable ? 'Billable time' : 'Non-billable time'}
              >
                <DollarSign className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setManualMode((m) => !m)}
                className="px-3 py-2.5 rounded-xl surface-subtle hover-surface text-xs font-medium text-ink-2 cursor-pointer"
              >
                {manualMode ? 'Live Timer' : '+ Manual'}
              </button>

              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {manualMode ? (
                  <>
                    <Plus className="w-4 h-4" /> Log Entry
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Timer
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl surface-card">
            <div className="text-xs text-ink-3 font-medium">Total Team Hours Logged</div>
            <div className="mt-2 text-2xl font-bold font-mono-num">
              {formatDurationHuman(stats.totalSeconds)}
            </div>
            <div className="mt-1 text-[11px] text-ink-3">Across {entries.length} recorded sessions</div>
          </div>

          <div className="p-4 rounded-2xl surface-card">
            <div className="text-xs text-ink-3 font-medium">Billable Utilization</div>
            <div className="mt-2 text-2xl font-bold font-mono-num text-emerald-500">
              {stats.billablePct}%
            </div>
            <div className="mt-1 text-[11px] text-ink-3">
              {formatDurationHuman(stats.billableSeconds)} billable
            </div>
          </div>

          <div className="p-4 rounded-2xl surface-card">
            <div className="text-xs text-ink-3 font-medium">Active Live Timers</div>
            <div className="mt-2 text-2xl font-bold font-mono-num text-indigo-500">
              {stats.activeTimers}
            </div>
            <div className="mt-1 text-[11px] text-ink-3">Synced across workspace in real time</div>
          </div>
        </div>

        {/* Team Workload Chart + Timesheet Entries */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Workload Breakdown */}
          <div className="lg:col-span-2 rounded-2xl surface-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-semibold">Team Workload Distribution</h2>
            </div>

            <div className="space-y-4">
              {stats.workload.map(({ user, seconds, activeTasks }) => {
                const widthPct = Math.max(6, Math.round((seconds / stats.maxSeconds) * 100));
                return (
                  <div key={user.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar user={user} size="xs" showPresence />
                        <span className="font-medium truncate">{user.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-ink-3">{activeTasks} open tasks</span>
                        <span className="font-mono-num font-semibold">
                          {formatDurationHuman(seconds)}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 rounded-full surface-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: user.avatarColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Time Entries */}
          <div className="lg:col-span-3 rounded-2xl surface-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">Recent Timesheet Entries</h2>
              </div>
              <span className="text-xs text-ink-3 font-mono-num">{entries.length} entries</span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {entries.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-3">
                  No time entries logged yet. Start the live timer above or add a manual entry.
                </div>
              ) : entries.map((entry) => {
                const isRunning = !entry.endedAt;
                const dur = isRunning
                  ? Math.max(0, Math.floor((tick - new Date(entry.startedAt).getTime()) / 1000))
                  : entry.durationSeconds;
                const canDelete =
                  entry.userId === currentUser.id || currentUser.role === 'Admin';

                return (
                  <div
                    key={entry.id}
                    className="py-3 flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar user={entry.user} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold truncate">
                            {entry.description}
                          </span>
                          {entry.task && (
                            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/12 text-indigo-500 dark:text-indigo-400 shrink-0">
                              {entry.task.key}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-ink-3 flex items-center gap-2 mt-0.5">
                          <span>{entry.user?.name}</span>
                          <span>·</span>
                          <span>{formatTimeShort(entry.startedAt)}</span>
                          {entry.billable && (
                            <span className="text-emerald-500 font-medium">$ Billable</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-num text-xs font-semibold ${
                          isRunning ? 'text-emerald-500 animate-pulse' : 'text-ink'
                        }`}
                      >
                        {isRunning ? formatDurationClock(dur) : formatDurationHuman(dur)}
                      </span>
                      {isRunning && entry.userId === currentUser.id ? (
                        <button
                          onClick={() => onStopTimer(entry.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 cursor-pointer"
                          title="Stop timer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                        </button>
                      ) : canDelete ? (
                        <button
                          onClick={() => onDeleteEntry(entry.id)}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 text-ink-3 transition-all cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
