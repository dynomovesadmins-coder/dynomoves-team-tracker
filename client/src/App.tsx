import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Menu, Zap } from 'lucide-react';
import { apiRequest, getStoredToken, setStoredToken } from './lib/api';
import type {
  Attachment,
  AttendanceSession,
  Channel,
  Message,
  PasswordResetRequest,
  Standup,
  Task,
  TimeEntry,
  User,
  WorkspaceSection,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { ChannelView } from './components/ChannelView';
import { ThreadPanel } from './components/ThreadPanel';
import { TaskBoardView } from './components/TaskBoardView';
import { CheckinsView } from './components/CheckinsView';
import { TimeTrackerView } from './components/TimeTrackerView';
import { TeamDirectoryView } from './components/TeamDirectoryView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import {
  CreateChannelModal,
  EditChannelModal,
  NewDmModal,
  StatusModal,
} from './components/WorkspaceModals';
import { ForcePasswordChangeModal, RecoveryCodesModal } from './components/SecurityModals';

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('dynomoves_theme');
    return saved ? saved === 'dark' : true;
  });

  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [connected, setConnected] = useState(false);

  const [users, setUsers] = useState<User[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [section, setSection] = useState<WorkspaceSection>({
    type: 'channel',
    channelId: 'ch-general',
  });

  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [activeThread, setActiveThread] = useState<Message | null>(null);
  const [incomingReply, setIncomingReply] = useState<Message | null>(null);
  const [typingByChannel, setTypingByChannel] = useState<Record<string, Record<string, string>>>({});

  const [tasks, setTasks] = useState<Task[]>([]);
  const [attendance, setAttendance] = useState<AttendanceSession[]>([]);
  const [standups, setStandups] = useState<Standup[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>([]);
  const [recoveryCodesToShow, setRecoveryCodesToShow] = useState<string[] | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [newDmOpen, setNewDmOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const sectionRef = useRef(section);
  sectionRef.current = section;

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((curr) => (curr === text ? null : curr));
    }, 2800);
  }, []);

  // Apply Dark / Light Theme
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('dynomoves_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUser) setSearchOpen((o) => !o);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentUser]);

  // Verify existing session on mount
  useEffect(() => {
    if (!token) {
      setBooting(false);
      return;
    }
    apiRequest<{ user: User }>('/api/auth/me')
      .then((res) => setCurrentUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setToken(null);
      })
      .finally(() => setBooting(false));
  }, [token]);

  const refreshChannels = useCallback(async () => {
    const res = await apiRequest<{ channels: Channel[] }>('/api/channels');
    setChannels(res.channels || []);
  }, []);

  const refreshTasks = useCallback(async () => {
    const res = await apiRequest<{ tasks: Task[] }>('/api/tasks');
    setTasks(res.tasks || []);
  }, []);

  const refreshAttendance = useCallback(async () => {
    const res = await apiRequest<{ sessions: AttendanceSession[] }>('/api/attendance');
    setAttendance(res.sessions || []);
  }, []);

  const refreshStandups = useCallback(async () => {
    const res = await apiRequest<{ standups: Standup[] }>('/api/standups');
    setStandups(res.standups || []);
  }, []);

  const refreshTimeEntries = useCallback(async () => {
    const res = await apiRequest<{ entries: TimeEntry[] }>('/api/time-entries');
    setTimeEntries(res.entries || []);
  }, []);

  const refreshUsers = useCallback(async () => {
    const res = await apiRequest<{ users: User[] }>('/api/users');
    setUsers(res.users || []);
  }, []);

  const refreshResetRequests = useCallback(async () => {
    try {
      const res = await apiRequest<{ requests: PasswordResetRequest[] }>(
        '/api/admin/reset-requests'
      );
      setResetRequests(res.requests || []);
    } catch {
      setResetRequests([]);
    }
  }, []);

  // Load workspace data once authenticated
  useEffect(() => {
    if (!currentUser) return;
    Promise.all([
      refreshUsers(),
      refreshChannels(),
      refreshTasks(),
      refreshAttendance(),
      refreshStandups(),
      refreshTimeEntries(),
      currentUser.role === 'Admin' ? refreshResetRequests() : Promise.resolve(),
    ]).catch((err) => console.error('Initial load error:', err));
  }, [
    currentUser?.id,
    currentUser?.role,
    refreshUsers,
    refreshChannels,
    refreshTasks,
    refreshAttendance,
    refreshStandups,
    refreshTimeEntries,
    refreshResetRequests,
  ]);

  // Load channel messages whenever active channel changes
  const activeChannelId = section.type === 'channel' ? section.channelId : null;

  useEffect(() => {
    if (!currentUser || !activeChannelId) return;
    let mounted = true;
    setMessagesLoading(true);
    setActiveThread(null);

    apiRequest<{ messages: Message[] }>(`/api/channels/${activeChannelId}/messages`)
      .then((res) => {
        if (mounted) setMessages(res.messages || []);
      })
      .finally(() => {
        if (mounted) setMessagesLoading(false);
      });

    // Mark channel read
    apiRequest(`/api/channels/${activeChannelId}/read`, { method: 'POST' })
      .then(() => {
        setChannels((prev) =>
          prev.map((c) => (c.id === activeChannelId ? { ...c, unreadCount: 0 } : c))
        );
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [currentUser?.id, activeChannelId]);

  // Real-time Socket.IO connection
  useEffect(() => {
    if (!currentUser || !token) return;

    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('user:updated', (u: User) => {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? u : x)));
      setCurrentUser((curr) => (curr && curr.id === u.id ? u : curr));
      setChannels((prev) =>
        prev.map((c) => (c.otherUser?.id === u.id ? { ...c, otherUser: u } : c))
      );
    });

    socket.on('user:joined', (u: User) => {
      setUsers((prev) => (prev.some((x) => x.id === u.id) ? prev : [...prev, u]));
    });

    socket.on('channel:created', () => {
      refreshChannels().catch(() => {});
    });

    socket.on('channel:updated', () => {
      refreshChannels().catch(() => {});
    });

    socket.on('channel:deleted', ({ channelId }: { channelId: string }) => {
      refreshChannels().catch(() => {});
      if (sectionRef.current.type === 'channel' && sectionRef.current.channelId === channelId) {
        setSection({ type: 'channel', channelId: 'ch-general' });
      }
    });

    socket.on('message:new', (msg: Message) => {
      const currSec = sectionRef.current;
      const viewingChannel = currSec.type === 'channel' && currSec.channelId === msg.channelId;

      if (viewingChannel) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        apiRequest(`/api/channels/${msg.channelId}/read`, { method: 'POST' }).catch(() => {});
      } else if (msg.userId !== currentUser.id) {
        setChannels((prev) =>
          prev.map((c) =>
            c.id === msg.channelId ? { ...c, unreadCount: (c.unreadCount || 0) + 1 } : c
          )
        );
      }
    });

    socket.on('message:updated', (msg: Message) => {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      setActiveThread((curr) => (curr && curr.id === msg.id ? msg : curr));
    });

    socket.on('message:deleted', ({ id }: { id: string }) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setActiveThread((curr) => (curr && curr.id === id ? null : curr));
    });

    socket.on('thread:reply', ({ reply, parent }: { reply: Message; parent: Message }) => {
      if (parent) {
        setMessages((prev) => prev.map((m) => (m.id === parent.id ? parent : m)));
        setActiveThread((curr) => (curr && curr.id === parent.id ? parent : curr));
      }
      if (reply) setIncomingReply(reply);
    });

    socket.on(
      'typing:update',
      ({
        channelId,
        userId,
        userName,
        isTyping,
      }: {
        channelId: string;
        userId: string;
        userName: string;
        isTyping: boolean;
      }) => {
        if (userId === currentUser.id) return;
        setTypingByChannel((prev) => {
          const nextChannel = { ...(prev[channelId] || {}) };
          if (isTyping) {
            nextChannel[userId] = userName;
          } else {
            delete nextChannel[userId];
          }
          return { ...prev, [channelId]: nextChannel };
        });
      }
    );

    socket.on('task:created', (task: Task) => {
      setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [task, ...prev]));
    });
    socket.on('task:updated', (task: Task) => {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    });
    socket.on('task:deleted', ({ id }: { id: string }) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
    });

    socket.on('attendance:updated', () => {
      refreshAttendance().catch(() => {});
    });
    socket.on('standup:created', (st: Standup) => {
      setStandups((prev) => (prev.some((s) => s.id === st.id) ? prev : [st, ...prev]));
    });
    socket.on('time:updated', () => {
      refreshTimeEntries().catch(() => {});
      refreshTasks().catch(() => {});
    });
    socket.on('reset-requests:updated', ({ requesterName }: { requesterName?: string } = {}) => {
      if (currentUser.role === 'Admin') {
        refreshResetRequests().catch(() => {});
        if (requesterName) {
          showToast(`Password reset requested by ${requesterName} — check Team Directory`);
        }
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    currentUser?.id,
    currentUser?.role,
    token,
    refreshChannels,
    refreshAttendance,
    refreshTimeEntries,
    refreshTasks,
    refreshResetRequests,
  ]);

  const activeChannel = useMemo(() => {
    if (section.type !== 'channel') return null;
    return channels.find((c) => c.id === section.channelId) || channels[0] || null;
  }, [section, channels]);

  const openTaskCount = useMemo(
    () => tasks.filter((t) => t.status !== 'done').length,
    [tasks]
  );

  const isClockedIn = useMemo(
    () =>
      Boolean(
        currentUser && attendance.some((a) => a.userId === currentUser.id && !a.clockOut)
      ),
    [attendance, currentUser]
  );

  const myRunningTimer = useMemo(
    () =>
      currentUser
        ? timeEntries.find((e) => e.userId === currentUser.id && !e.endedAt) || null
        : null,
    [timeEntries, currentUser]
  );

  // Handlers
  async function handleStartDm(targetUserId: string) {
    const res = await apiRequest<{ channel: Channel }>('/api/channels/dm', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
    await refreshChannels();
    setSection({ type: 'channel', channelId: res.channel.id });
  }

  async function handleCreateChannel(payload: {
    name: string;
    description: string;
    type: 'public' | 'private';
    memberIds: string[];
  }) {
    const res = await apiRequest<{ channel: Channel }>('/api/channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshChannels();
    setSection({ type: 'channel', channelId: res.channel.id });
    showToast(`Created #${res.channel.displayName}`);
  }

  async function handleSendMessage(content: string, attachments: Attachment[]) {
    if (!activeChannel) return;
    await apiRequest(`/api/channels/${activeChannel.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, attachments }),
    });
  }

  async function handleReact(messageId: string, emoji: string) {
    await apiRequest(`/api/messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  }

  async function handleEditMessage(messageId: string, content: string) {
    await apiRequest(`/api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
  }

  async function handleDeleteMessage(messageId: string) {
    await apiRequest(`/api/messages/${messageId}`, { method: 'DELETE' });
  }

  async function handleTogglePin(messageId: string, isPinned: boolean) {
    await apiRequest(`/api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPinned }),
    });
    showToast(isPinned ? 'Message pinned to channel' : 'Message unpinned');
  }

  async function handleStartTimerForTask(task: Task) {
    await apiRequest('/api/time-entries/start', {
      method: 'POST',
      body: JSON.stringify({
        taskId: task.id,
        description: `${task.key}: ${task.title}`,
        billable: true,
      }),
    });
    await refreshTimeEntries();
    showToast(`Started live timer for ${task.key}`);
  }

  async function handleStopTimer(entryId: string) {
    await apiRequest(`/api/time-entries/${entryId}/stop`, { method: 'POST' });
    await refreshTimeEntries();
    await refreshTasks();
    showToast('Timer stopped and logged');
  }

  function handleLogout() {
    socketRef.current?.disconnect();
    setStoredToken(null);
    setToken(null);
    setCurrentUser(null);
  }

  if (booting) {
    return (
      <div className="h-screen surface-canvas flex flex-col items-center justify-center gap-3 text-ink-2">
        <img
          src="/icon.png"
          alt="DynoMoves"
          className="w-12 h-12 object-contain animate-pulse"
        />
        <div className="text-xs font-medium">Loading DynoMoves Workspace...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthScreen
        onAuthenticated={(user, jwtToken, initialCodes) => {
          setToken(jwtToken);
          setCurrentUser(user);
          if (initialCodes && initialCodes.length > 0) {
            setRecoveryCodesToShow(initialCodes);
          }
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />
    );
  }

  const typingList = activeChannel
    ? Object.values(typingByChannel[activeChannel.id] || {})
    : [];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col lg:flex-row surface-canvas text-ink">
      {/* Mobile Top Bar */}
      <div className="lg:hidden h-12 px-3 border-b border-hairline surface-sidebar flex items-center justify-between shrink-0">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="p-2 rounded-lg hover-surface text-ink-2 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="DynoMoves" className="h-4.5 w-auto object-contain" />
        </div>
        <div className="w-9" />
      </div>

      {/* Left Sidebar */}
      <Sidebar
        currentUser={currentUser}
        channels={channels}
        section={section}
        openTaskCount={openTaskCount}
        pendingResetCount={currentUser.role === 'Admin' ? resetRequests.length : 0}
        isClockedIn={isClockedIn}
        runningTimer={myRunningTimer}
        connected={connected}
        isDark={isDark}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onSelectSection={(next) => setSection(next)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCreateChannel={() => setCreateChannelOpen(true)}
        onOpenEditChannel={(ch) => setEditingChannel(ch)}
        onOpenNewDm={() => setNewDmOpen(true)}
        onOpenStatus={() => setStatusOpen(true)}
        onStopTimer={handleStopTimer}
        onToggleTheme={() => setIsDark((d) => !d)}
        onLogout={handleLogout}
      />

      {/* Main Workspace Area */}
      <main className="flex-1 flex min-w-0 h-[calc(100vh-3rem)] lg:h-full overflow-hidden">
        {section.type === 'channel' && activeChannel && (
          <>
            <ChannelView
              channel={activeChannel}
              messages={messages}
              currentUser={currentUser}
              typingUsers={typingList}
              loading={messagesLoading}
              onSendMessage={handleSendMessage}
              onReact={handleReact}
              onOpenThread={(m) => setActiveThread(m)}
              onEditMessage={handleEditMessage}
              onDeleteMessage={handleDeleteMessage}
              onTogglePin={handleTogglePin}
              onTypingChange={(isTyping) => {
                socketRef.current?.emit(isTyping ? 'typing:start' : 'typing:stop', {
                  channelId: activeChannel.id,
                });
              }}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenTasks={() => setSection({ type: 'tasks' })}
              onEditChannel={(ch) => setEditingChannel(ch)}
            />
            {activeThread && (
              <ThreadPanel
                parentMessage={activeThread}
                currentUser={currentUser}
                channelName={activeChannel.displayName}
                incomingReply={incomingReply}
                onClose={() => setActiveThread(null)}
                onReact={handleReact}
                onEditMessage={handleEditMessage}
                onDeleteMessage={handleDeleteMessage}
                onTogglePin={handleTogglePin}
              />
            )}
          </>
        )}

        {section.type === 'tasks' && (
          <TaskBoardView
            tasks={tasks}
            users={users}
            channels={channels}
            currentUser={currentUser}
            onCreateTask={async (payload) => {
              await apiRequest('/api/tasks', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              showToast('Task created & announced');
            }}
            onUpdateTask={async (taskId, payload) => {
              await apiRequest(`/api/tasks/${taskId}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              });
            }}
            onDeleteTask={async (taskId) => {
              await apiRequest(`/api/tasks/${taskId}`, { method: 'DELETE' });
              showToast('Task removed');
            }}
            onStartTimerForTask={handleStartTimerForTask}
          />
        )}

        {section.type === 'checkins' && (
          <CheckinsView
            currentUser={currentUser}
            sessions={attendance}
            standups={standups}
            onClockIn={async (note) => {
              await apiRequest('/api/attendance/clock-in', {
                method: 'POST',
                body: JSON.stringify({ note }),
              });
              await refreshAttendance();
              showToast('Clocked in — have a great shift!');
            }}
            onClockOut={async () => {
              await apiRequest('/api/attendance/clock-out', { method: 'POST' });
              await refreshAttendance();
              showToast('Clocked out — shift saved');
            }}
            onSubmitStandup={async (payload) => {
              await apiRequest('/api/standups', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              await refreshStandups();
              showToast('Daily check-in submitted');
            }}
          />
        )}

        {section.type === 'time' && (
          <TimeTrackerView
            currentUser={currentUser}
            users={users}
            tasks={tasks}
            entries={timeEntries}
            onStartTimer={async (payload) => {
              await apiRequest('/api/time-entries/start', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              await refreshTimeEntries();
              showToast('Live timer started');
            }}
            onStopTimer={handleStopTimer}
            onAddManualEntry={async (payload) => {
              await apiRequest('/api/time-entries', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              await refreshTimeEntries();
              await refreshTasks();
              showToast('Time entry logged');
            }}
            onDeleteEntry={async (entryId) => {
              await apiRequest(`/api/time-entries/${entryId}`, { method: 'DELETE' });
              await refreshTimeEntries();
              await refreshTasks();
            }}
          />
        )}

        {section.type === 'team' && (
          <TeamDirectoryView
            users={users}
            tasks={tasks}
            timeEntries={timeEntries}
            resetRequests={resetRequests}
            currentUser={currentUser}
            onStartDm={handleStartDm}
            onAddMember={async (payload) => {
              await apiRequest('/api/users', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              await refreshUsers();
              showToast(`Added ${payload.name} to DynoMoves`);
            }}
            onUpdateRole={async (userId, role) => {
              await apiRequest(`/api/users/${userId}/role`, {
                method: 'PATCH',
                body: JSON.stringify({ role }),
              });
              await refreshUsers();
              showToast('Member role updated');
            }}
            onAdminResetPassword={async (userId) => {
              const res = await apiRequest<{ temporaryPassword: string; user: User }>(
                `/api/admin/users/${userId}/reset-password`,
                { method: 'POST' }
              );
              await refreshResetRequests();
              showToast(`Temporary password issued for ${res.user.name}`);
              return res;
            }}
          />
        )}
      </main>

      {/* Modals */}
      <CommandPaletteModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectChannel={(channelId) => setSection({ type: 'channel', channelId })}
        onSelectTasks={() => setSection({ type: 'tasks' })}
        onStartDm={handleStartDm}
      />

      <CreateChannelModal
        open={createChannelOpen}
        users={users}
        currentUser={currentUser}
        onClose={() => setCreateChannelOpen(false)}
        onCreate={handleCreateChannel}
      />

      <EditChannelModal
        channel={editingChannel}
        users={users}
        currentUser={currentUser}
        onClose={() => setEditingChannel(null)}
        onSave={async (channelId, payload) => {
          const res = await apiRequest<{ channel: Channel }>(`/api/channels/${channelId}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          await refreshChannels();
          showToast(`Updated #${res.channel.displayName}`);
        }}
        onDelete={async (channelId) => {
          await apiRequest(`/api/channels/${channelId}`, { method: 'DELETE' });
          await refreshChannels();
          if (section.type === 'channel' && section.channelId === channelId) {
            setSection({ type: 'channel', channelId: 'ch-general' });
          }
          showToast('Channel deleted');
        }}
      />

      <NewDmModal
        open={newDmOpen}
        users={users}
        currentUser={currentUser}
        onClose={() => setNewDmOpen(false)}
        onSelectUser={handleStartDm}
      />

      <StatusModal
        open={statusOpen}
        user={currentUser}
        onClose={() => setStatusOpen(false)}
        onSave={async (payload) => {
          const res = await apiRequest<{ user: User }>('/api/users/me', {
            method: 'PATCH',
            body: JSON.stringify(payload),
          });
          setCurrentUser(res.user);
          showToast('Status updated');
        }}
        onGeneratedRecoveryCodes={(codes) => setRecoveryCodesToShow(codes)}
        onPasswordChanged={(u) => {
          setCurrentUser(u);
          showToast('Password updated');
        }}
      />

      {currentUser.mustChangePassword && (
        <ForcePasswordChangeModal
          user={currentUser}
          onUpdated={(u) => {
            setCurrentUser(u);
            showToast('New password saved');
          }}
        />
      )}

      {recoveryCodesToShow && (
        <RecoveryCodesModal
          codes={recoveryCodesToShow}
          user={currentUser}
          onClose={() => setRecoveryCodesToShow(null)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
