import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Filter,
  KanbanSquare,
  LayoutList,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Channel, Task, TaskPriority, TaskStatus, User } from '../types';
import { Avatar } from './Avatar';
import { formatDurationHuman } from '../lib/format';

const COLUMNS: { id: TaskStatus; label: string; dot: string }[] = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-slate-400' },
  { id: 'todo', label: 'To Do', dot: 'bg-sky-500' },
  { id: 'in_progress', label: 'In Progress', dot: 'bg-indigo-500' },
  { id: 'review', label: 'In Review', dot: 'bg-amber-500' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-500' },
];

const PRIORITY_META: Record<TaskPriority, { label: string; badge: string }> = {
  urgent: {
    label: 'Urgent',
    badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25',
  },
  high: {
    label: 'High',
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
  medium: {
    label: 'Medium',
    badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
  },
  low: {
    label: 'Low',
    badge: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

interface TaskBoardViewProps {
  tasks: Task[];
  users: User[];
  channels: Channel[];
  currentUser: User;
  onCreateTask: (payload: any) => Promise<void>;
  onUpdateTask: (taskId: string, payload: any) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onStartTimerForTask: (task: Task) => Promise<void>;
}

export const TaskBoardView: React.FC<TaskBoardViewProps> = ({
  tasks,
  users,
  channels,
  currentUser,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onStartTimerForTask,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [query, setQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Modal form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [channelId, setChannelId] = useState<string>('ch-sprint');
  const [tagsInput, setTagsInput] = useState('');
  const [estimateHours, setEstimateHours] = useState('4');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  const publicChannels = useMemo(
    () => channels.filter((c) => c.type !== 'dm'),
    [channels]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (assigneeFilter === 'mine' && t.assigneeId !== currentUser.id) return false;
      if (assigneeFilter !== 'all' && assigneeFilter !== 'mine' && t.assigneeId !== assigneeFilter)
        return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        if (
          !t.title.toLowerCase().includes(q) &&
          !t.key.toLowerCase().includes(q) &&
          !t.description.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, assigneeFilter, priorityFilter, query, currentUser.id]);

  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const progressPct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  function openCreateModal(defaultStatus: TaskStatus = 'todo') {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setStatus(defaultStatus);
    setPriority('medium');
    setAssigneeId(currentUser.id);
    setChannelId('ch-sprint');
    setTagsInput('');
    setEstimateHours('4');
    setDueDate('');
    setModalOpen(true);
  }

  function openEditModal(task: Task) {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setAssigneeId(task.assigneeId || '');
    setChannelId(task.channelId || 'ch-sprint');
    setTagsInput(task.tags.join(', '));
    setEstimateHours(String(task.estimateHours || 0));
    setDueDate(task.dueDate || '');
    setModalOpen(true);
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const parsedTags = tagsInput
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigneeId: assigneeId || null,
      channelId: channelId || 'ch-sprint',
      tags: parsedTags,
      estimateHours: Number(estimateHours) || 0,
      dueDate: dueDate || null,
    };

    try {
      if (editingTask) {
        await onUpdateTask(editingTask.id, payload);
      } else {
        await onCreateTask(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDrop(colStatus: TaskStatus) {
    setDragOverCol(null);
    if (!dragTaskId) return;
    const task = tasks.find((t) => t.id === dragTaskId);
    setDragTaskId(null);
    if (!task || task.status === colStatus) return;
    await onUpdateTask(task.id, { status: colStatus });
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas">
      {/* Header */}
      <header className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold tracking-tight">Sprint Task Board</h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/12 text-indigo-500 dark:text-indigo-400 font-mono-num">
              {doneCount}/{tasks.length} Done ({progressPct}%)
            </span>
          </div>
          <p className="text-xs text-ink-3 mt-0.5">
            Drag cards across columns — status changes automatically notify linked Slack channels.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex p-0.5 rounded-xl surface-subtle">
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'kanban' ? 'surface-card shadow-xs text-ink' : 'text-ink-2'
              }`}
            >
              <KanbanSquare className="w-3.5 h-3.5" /> Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list' ? 'surface-card shadow-xs text-ink' : 'text-ink-2'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" /> List
            </button>
          </div>

          <button
            onClick={() => openCreateModal('todo')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>
      </header>

      {/* Filters Toolbar */}
      <div className="px-6 py-3 border-b border-hairline flex flex-wrap items-center gap-2.5 shrink-0 surface-sidebar/50">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by key or title..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg surface-card text-xs outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-ink-3" />
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg surface-card text-xs outline-none cursor-pointer"
          >
            <option value="all">All Assignees</option>
            <option value="mine">Assigned to Me</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg surface-card text-xs outline-none cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        {/* Sprint progress bar */}
        <div className="ml-auto hidden lg:flex items-center gap-2.5">
          <span className="text-[11px] text-ink-3">Sprint Velocity</span>
          <div className="w-32 h-2 rounded-full surface-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#59B347] via-[#8DC440] to-[#F0E113] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Content: Kanban or List */}
      {viewMode === 'kanban' ? (
        <div className="flex-1 overflow-x-auto p-5">
          <div className="flex gap-4 h-full min-w-max">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.id);
              const isDropTarget = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={() => handleDrop(col.id)}
                  className={`w-[290px] flex flex-col rounded-2xl p-2.5 transition-colors border ${
                    isDropTarget
                      ? 'bg-indigo-500/8 border-indigo-500/40'
                      : 'surface-sidebar border-hairline'
                  }`}
                >
                  <div className="px-2 py-1.5 flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                      <span className="text-xs font-semibold">{col.label}</span>
                      <span className="text-[11px] font-mono-num text-ink-3 px-1.5 py-0.5 rounded-md surface-subtle">
                        {colTasks.length}
                      </span>
                    </div>
                    <button
                      onClick={() => openCreateModal(col.id)}
                      className="p-1 rounded-lg hover-surface text-ink-3 hover:text-ink cursor-pointer"
                      title={`Add task to ${col.label}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                    {colTasks.map((task) => {
                      const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={() => setDragTaskId(task.id)}
                          onDragEnd={() => {
                            setDragTaskId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => openEditModal(task)}
                          className="p-3.5 rounded-xl surface-card hover:border-indigo-500/40 transition-all cursor-pointer group shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="font-mono-num text-[11px] font-semibold text-ink-3">
                              {task.key}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${pMeta.badge}`}
                            >
                              {pMeta.label}
                            </span>
                          </div>

                          <h3 className="text-[13px] font-semibold leading-snug text-ink group-hover:text-indigo-500 dark:group-hover:text-indigo-400 transition-colors">
                            {task.title}
                          </h3>

                          {task.tags.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {task.tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0.5 rounded-md surface-subtle text-ink-2"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="mt-3 pt-2.5 border-t border-hairline flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[11px] text-ink-3">
                              {task.dueDate && (
                                <span className="inline-flex items-center gap-1 font-mono-num">
                                  <Calendar className="w-3 h-3" />
                                  {task.dueDate.slice(5)}
                                </span>
                              )}
                              {task.loggedSeconds > 0 && (
                                <span className="inline-flex items-center gap-1 font-mono-num text-indigo-500 dark:text-indigo-400">
                                  <Clock className="w-3 h-3" />
                                  {formatDurationHuman(task.loggedSeconds)}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStartTimerForTask(task);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 transition-all cursor-pointer"
                                title="Start live timer on this task"
                              >
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                              {task.assignee ? (
                                <Avatar user={task.assignee} size="xs" />
                              ) : (
                                <span className="w-5 h-5 rounded-md border border-dashed border-strong inline-block" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="surface-card rounded-2xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-ink-3 surface-sidebar">
                  <th className="py-3 px-4 font-semibold">Key</th>
                  <th className="py-3 px-4 font-semibold">Title</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Priority</th>
                  <th className="py-3 px-4 font-semibold">Assignee</th>
                  <th className="py-3 px-4 font-semibold">Logged</th>
                  <th className="py-3 px-4 font-semibold text-right">Timer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                {filteredTasks.map((t) => {
                  const pMeta = PRIORITY_META[t.priority] || PRIORITY_META.medium;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => openEditModal(t)}
                      className="hover:bg-[var(--bg-subtle)]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono-num font-semibold text-indigo-500 dark:text-indigo-400">
                        {t.key}
                      </td>
                      <td className="py-3 px-4 font-medium text-ink">{t.title}</td>
                      <td className="py-3 px-4">
                        <select
                          value={t.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => onUpdateTask(t.id, { status: e.target.value })}
                          className="px-2 py-1 rounded-lg surface-subtle text-xs outline-none cursor-pointer"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pMeta.badge}`}>
                          {pMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {t.assignee ? (
                          <div className="flex items-center gap-2">
                            <Avatar user={t.assignee} size="xs" />
                            <span>{t.assignee.name}</span>
                          </div>
                        ) : (
                          <span className="text-ink-3">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-ink-2">
                        {t.loggedSeconds > 0 ? formatDurationHuman(t.loggedSeconds) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartTimerForTask(t);
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" /> Track
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Task Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl surface-card shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <h2 className="font-bold text-base">
                  {editingTask ? `Edit ${editingTask.key}` : 'Create New Sprint Task'}
                </h2>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">Task Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Add webhook alert retries"
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Acceptance criteria, links, or notes..."
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-sm outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  >
                    <option value="urgent">Urgent</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">Assignee</label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-2 mb-1">
                    Broadcast Updates To
                  </label>
                  <select
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  >
                    {publicChannels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-ink-2 mb-1">Est. Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={estimateHours}
                    onChange={(e) => setEstimateHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-ink-2 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-2 mb-1">
                  Tags (comma separated)
                </label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="frontend, realtime, priority"
                  className="w-full px-3 py-2 rounded-xl surface-subtle border border-hairline text-xs outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-hairline">
                {editingTask ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteTask(editingTask.id);
                      setModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-xl text-rose-500 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Task
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl surface-subtle text-ink-2 text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
