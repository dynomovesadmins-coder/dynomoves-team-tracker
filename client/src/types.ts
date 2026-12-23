export type PresenceStatus = 'online' | 'away' | 'busy' | 'offline';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: 'Admin' | 'Lead' | 'Member' | string;
  title: string;
  avatarColor: string;
  avatarInitials: string;
  presence: PresenceStatus;
  statusEmoji: string;
  statusText: string;
  mustChangePassword?: boolean;
  createdAt?: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  user: User | null;
  status: string;
  createdAt: string;
}

export interface Channel {
  id: string;
  name: string;
  displayName: string;
  description: string;
  type: 'public' | 'private' | 'dm';
  createdBy: string;
  createdAt: string;
  memberIds: string[];
  memberCount: number;
  otherUser: User | null;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  size: number;
  mimeType: string;
}

export interface ReactionGroup {
  emoji: string;
  userIds: string[];
  count: number;
}

export interface Message {
  id: string;
  channelId: string;
  userId: string;
  user: User | null;
  parentId: string | null;
  content: string;
  kind: 'text' | 'system' | 'task_update' | 'standup';
  metadata: Record<string, any> | null;
  attachments: Attachment[];
  isPinned: boolean;
  editedAt: string | null;
  createdAt: string;
  reactions: ReactionGroup[];
  replyCount: number;
  lastReplyAt: string | null;
  replyAuthors: User[];
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export interface Task {
  id: string;
  key: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assignee: User | null;
  reporterId: string;
  reporter: User | null;
  channelId: string | null;
  tags: string[];
  estimateHours: number;
  dueDate: string | null;
  position: number;
  loggedSeconds: number;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceSession {
  id: string;
  userId: string;
  user: User | null;
  clockIn: string;
  clockOut: string | null;
  note: string;
  date: string;
}

export type StandupMood = 'energized' | 'focused' | 'steady' | 'stretched' | 'blocked';

export interface Standup {
  id: string;
  userId: string;
  user: User | null;
  date: string;
  mood: StandupMood;
  yesterday: string;
  today: string;
  blockers: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  userId: string;
  user: User | null;
  taskId: string | null;
  task: { id: string; key: string; title: string; status: string; priority: string } | null;
  description: string;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  billable: boolean;
  createdAt: string;
}

export type WorkspaceSection =
  | { type: 'channel'; channelId: string }
  | { type: 'tasks' }
  | { type: 'checkins' }
  | { type: 'time' }
  | { type: 'team' };
