import React, { useEffect, useState } from 'react';
import {
  Hash,
  KanbanSquare,
  Lock,
  MessageSquare,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Channel, Message, Task, User } from '../types';
import { Avatar } from './Avatar';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onSelectChannel: (channelId: string) => void;
  onSelectTasks: () => void;
  onStartDm: (userId: string) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onSelectChannel,
  onSelectTasks,
  onStartDm,
}) => {
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    channels: Channel[];
    messages: Message[];
    tasks: Task[];
    users: User[];
  }>({ channels: [], messages: [], tasks: [], users: [] });

  useEffect(() => {
    if (!open) {
      setQ('');
      setResults({ channels: [], messages: [], tasks: [], users: [] });
      return;
    }
    const timer = window.setTimeout(() => {
      if (!q.trim()) {
        setResults({ channels: [], messages: [], tasks: [], users: [] });
        return;
      }
      setLoading(true);
      apiRequest<typeof results>(`/api/search?q=${encodeURIComponent(q.trim())}`)
        .then((res) => setResults(res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [q, open]);

  if (!open) return null;

  const hasAny =
    results.channels.length > 0 ||
    results.tasks.length > 0 ||
    results.users.length > 0 ||
    results.messages.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl surface-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-hairline flex items-center gap-3">
          <Search className="w-4 h-4 text-ink-3 shrink-0" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search channels, messages, tasks (DYN-102), or teammates..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover-surface text-ink-3 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {!q.trim() ? (
            <div className="py-8 text-center text-xs text-ink-3">
              Type to search across every channel, message, task, and teammate in DynoMoves.
            </div>
          ) : loading ? (
            <div className="py-8 text-center text-xs text-ink-3">Searching workspace...</div>
          ) : !hasAny ? (
            <div className="py-8 text-center text-xs text-ink-3">
              No matches found for “{q}”.
            </div>
          ) : (
            <>
              {results.channels.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                    Channels & DMs
                  </div>
                  {results.channels.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        onSelectChannel(c.id);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover-surface flex items-center gap-2.5 text-left text-xs cursor-pointer"
                    >
                      {c.type === 'private' ? (
                        <Lock className="w-3.5 h-3.5 text-ink-3" />
                      ) : (
                        <Hash className="w-3.5 h-3.5 text-ink-3" />
                      )}
                      <span className="font-semibold">{c.displayName}</span>
                      <span className="text-ink-3 truncate">{c.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.tasks.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                    Tasks
                  </div>
                  {results.tasks.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        onSelectTasks();
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover-surface flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <KanbanSquare className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="font-mono-num font-semibold text-indigo-500">{t.key}</span>
                        <span className="truncate font-medium">{t.title}</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full surface-subtle text-ink-2 capitalize shrink-0">
                        {t.status.replace('_', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.users.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                    Teammates
                  </div>
                  {results.users.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => {
                        onStartDm(u.id);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover-surface flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar user={u} size="xs" showPresence />
                        <span className="font-semibold">{u.name}</span>
                        <span className="text-ink-3">{u.title}</span>
                      </div>
                      <span className="text-[11px] text-indigo-500">DM →</span>
                    </button>
                  ))}
                </div>
              )}

              {results.messages.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-3">
                    Messages
                  </div>
                  {results.messages.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        onSelectChannel(m.channelId);
                        onClose();
                      }}
                      className="w-full px-3 py-2 rounded-xl hover-surface flex items-start gap-2.5 text-left text-xs cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-ink-3 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold">{m.user?.name}</div>
                        <div className="text-ink-2 truncate">{m.content}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
