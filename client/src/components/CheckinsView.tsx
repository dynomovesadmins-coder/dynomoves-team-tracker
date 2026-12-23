import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AttendanceSession, Standup, StandupMood, User } from '../types';
import { Avatar } from './Avatar';
import { formatDurationClock, formatDurationHuman, formatTimeShort } from '../lib/format';

const MOODS: { id: StandupMood; emoji: string; label: string }[] = [
  { id: 'energized', emoji: '⚡', label: 'Energized' },
  { id: 'focused', emoji: '🎯', label: 'Focused' },
  { id: 'steady', emoji: '🙂', label: 'Steady' },
  { id: 'stretched', emoji: '😅', label: 'Stretched' },
  { id: 'blocked', emoji: '🚧', label: 'Blocked' },
];

interface CheckinsViewProps {
  currentUser: User;
  sessions: AttendanceSession[];
  standups: Standup[];
  onClockIn: (note: string) => Promise<void>;
  onClockOut: () => Promise<void>;
  onSubmitStandup: (payload: {
    mood: StandupMood;
    yesterday: string;
    today: string;
    blockers: string;
    postToChannel: boolean;
  }) => Promise<void>;
}

export const CheckinsView: React.FC<CheckinsViewProps> = ({
  currentUser,
  sessions,
  standups,
  onClockIn,
  onClockOut,
  onSubmitStandup,
}) => {
  const [tick, setTick] = useState(Date.now());
  const [shiftNote, setShiftNote] = useState('');
  const [clockBusy, setClockBusy] = useState(false);

  const [mood, setMood] = useState<StandupMood>('focused');
  const [yesterday, setYesterday] = useState('');
  const [today, setToday] = useState('');
  const [blockers, setBlockers] = useState('');
  const [postToChannel, setPostToChannel] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const myActiveSession = useMemo(
    () => sessions.find((s) => s.userId === currentUser.id && !s.clockOut) || null,
    [sessions, currentUser.id]
  );

  const activeTeamSessions = useMemo(
    () => sessions.filter((s) => !s.clockOut),
    [sessions]
  );

  const myShiftSeconds = myActiveSession
    ? Math.max(0, Math.floor((tick - new Date(myActiveSession.clockIn).getTime()) / 1000))
    : 0;

  async function handleClockToggle() {
    setClockBusy(true);
    try {
      if (myActiveSession) {
        await onClockOut();
      } else {
        await onClockIn(shiftNote);
      }
    } finally {
      setClockBusy(false);
    }
  }

  async function handleStandupSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!yesterday.trim() || !today.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitStandup({
        mood,
        yesterday: yesterday.trim(),
        today: today.trim(),
        blockers: blockers.trim(),
        postToChannel,
      });
      setYesterday('');
      setToday('');
      setBlockers('');
      setSubmittedNotice(true);
      window.setTimeout(() => setSubmittedNotice(false), 3000);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas overflow-y-auto">
      {/* Header */}
      <header className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Daily Check-ins & Attendance</h1>
          <p className="text-xs text-ink-3 mt-0.5">
            Track live shifts, share daily standup priorities, and keep blockers visible to the team.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl surface-card text-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold font-mono-num">{activeTeamSessions.length}</span>
          <span className="text-ink-2">teammates clocked in right now</span>
        </div>
      </header>

      <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
        {/* Top Grid: Clock-in Hero + Who's Working */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Clock In/Out Card */}
          <div className="lg:col-span-2 rounded-2xl surface-card p-5 flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none absolute -top-16 -right-16 w-40 h-40 rounded-full bg-indigo-500/12 blur-2xl" />
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Your Shift Status
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    myActiveSession
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'surface-subtle text-ink-3'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      myActiveSession ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                    }`}
                  />
                  {myActiveSession ? 'Clocked In' : 'Off Shift'}
                </span>
              </div>

              <div className="mt-4 font-mono-num text-3xl font-bold tracking-tight">
                {myActiveSession ? formatDurationClock(myShiftSeconds) : '00:00:00'}
              </div>
              <p className="text-xs text-ink-3 mt-1">
                {myActiveSession
                  ? `Started at ${formatTimeShort(myActiveSession.clockIn)}${
                      myActiveSession.note ? ` · ${myActiveSession.note}` : ''
                    }`
                  : 'Clock in to mark yourself active on today’s roster.'}
              </p>

              {!myActiveSession && (
                <input
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Shift note (e.g. HQ, Remote, On-site)"
                  className="mt-4 w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
                />
              )}
            </div>

            <button
              onClick={handleClockToggle}
              disabled={clockBusy}
              className={`mt-5 w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                myActiveSession
                  ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
              }`}
            >
              {myActiveSession ? (
                <>
                  <LogOut className="w-4 h-4" /> Clock Out & End Shift
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" /> Clock In Now
                </>
              )}
            </button>
          </div>

          {/* Live Roster */}
          <div className="lg:col-span-3 rounded-2xl surface-card p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">Live Attendance Roster</h2>
              </div>
              <span className="text-[11px] text-ink-3">Updated live</span>
            </div>

            {activeTeamSessions.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-3">
                No one is clocked in yet today. Be the first!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeTeamSessions.map((s) => {
                  const elapsed = Math.max(
                    0,
                    Math.floor((tick - new Date(s.clockIn).getTime()) / 1000)
                  );
                  return (
                    <div
                      key={s.id}
                      className="p-3 rounded-xl surface-subtle flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar user={s.user} size="sm" showPresence />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{s.user?.name}</div>
                          <div className="text-[11px] text-ink-3 truncate">
                            {s.note || s.user?.title}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatDurationHuman(elapsed)}
                        </div>
                        <div className="text-[10px] text-ink-3">
                          in {formatTimeShort(s.clockIn)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Grid: Standup Composer + Team Standups Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Daily Standup Form */}
          <div className="lg:col-span-2 rounded-2xl surface-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-semibold">Post Daily Check-in</h2>
            </div>

            <form onSubmit={handleStandupSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1.5">
                  How are you feeling today?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MOODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMood(m.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        mood === m.id
                          ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-500 dark:text-indigo-300'
                          : 'surface-subtle border-transparent text-ink-2 hover:border-hairline'
                      }`}
                    >
                      {m.emoji} {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">
                  What did you finish yesterday?
                </label>
                <textarea
                  required
                  rows={2}
                  value={yesterday}
                  onChange={(e) => setYesterday(e.target.value)}
                  placeholder="Shipped PRs, resolved tickets, client calls..."
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">
                  What’s your top priority today?
                </label>
                <textarea
                  required
                  rows={2}
                  value={today}
                  onChange={(e) => setToday(e.target.value)}
                  placeholder="Key milestones or DYN-XXX tasks for today..."
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">
                  Any blockers? (optional)
                </label>
                <input
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  placeholder="Waiting on review, credentials, or decisions..."
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-ink-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postToChannel}
                  onChange={(e) => setPostToChannel(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                Auto-share check-in summary to <strong className="text-ink">#daily-standups</strong>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Posting...' : 'Submit Daily Check-in'}
              </button>

              {submittedNotice && (
                <div className="text-xs text-emerald-500 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Check-in published!
                </div>
              )}
            </form>
          </div>

          {/* Recent Standups Feed */}
          <div className="lg:col-span-3 rounded-2xl surface-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-semibold">Team Standup Updates</h2>
              </div>
              <span className="text-xs text-ink-3 font-mono-num">{standups.length} updates</span>
            </div>

            <div className="space-y-3.5">
              {standups.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-3">
                  No daily check-ins posted yet. Submit the first update using the form on the left.
                </div>
              ) : standups.map((st) => {
                const moodObj = MOODS.find((m) => m.id === st.mood) || MOODS[1];
                return (
                  <div key={st.id} className="p-4 rounded-xl surface-subtle space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar user={st.user} size="sm" showPresence />
                        <div>
                          <div className="text-xs font-semibold">{st.user?.name}</div>
                          <div className="text-[11px] text-ink-3">
                            {st.date} · {formatTimeShort(st.createdAt)}
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full surface-card text-[11px] font-medium">
                        {moodObj.emoji} {moodObj.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-3 mb-0.5">
                          Completed
                        </div>
                        <p className="text-ink/90 leading-relaxed">{st.yesterday}</p>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-3 mb-0.5">
                          Today’s Focus
                        </div>
                        <p className="text-ink/90 leading-relaxed">{st.today}</p>
                      </div>
                    </div>

                    {st.blockers && (
                      <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs">
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          Blocker:{' '}
                        </span>
                        <span className="text-ink">{st.blockers}</span>
                      </div>
                    )}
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
