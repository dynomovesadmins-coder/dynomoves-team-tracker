import React from 'react';
import { Clock, KanbanSquare, Mail, MessageSquare, Shield } from 'lucide-react';
import type { Task, TimeEntry, User } from '../types';
import { Avatar } from './Avatar';
import { formatDurationHuman } from '../lib/format';

interface TeamDirectoryViewProps {
  users: User[];
  tasks: Task[];
  timeEntries: TimeEntry[];
  currentUser: User;
  onStartDm: (userId: string) => void;
}

export const TeamDirectoryView: React.FC<TeamDirectoryViewProps> = ({
  users,
  tasks,
  timeEntries,
  currentUser,
  onStartDm,
}) => {
  const onlineCount = users.filter((u) => u.presence === 'online').length;

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas overflow-y-auto">
      <header className="px-6 py-4 border-b border-hairline flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-lg font-bold tracking-tight">DynoMoves Team Directory</h1>
          <p className="text-xs text-ink-3 mt-0.5">
            {users.length} teammates · {onlineCount} online right now
          </p>
        </div>
      </header>

      <div className="p-6 max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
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

                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full surface-subtle text-ink-2">
                    <Shield className="w-2.5 h-2.5" /> {u.role}
                  </span>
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
                <span className="text-[11px] text-ink-3 flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 shrink-0" /> {u.email}
                </span>
                <button
                  onClick={() => onStartDm(u.id)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600/12 hover:bg-indigo-600 text-indigo-500 dark:text-indigo-400 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Message
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
