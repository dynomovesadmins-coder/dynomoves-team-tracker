import { db, sanitizeUser } from './db.js';

export function getUsersMap() {
  const rows = db.prepare('SELECT * FROM users').all();
  const map = new Map();
  for (const r of rows) {
    map.set(r.id, sanitizeUser(r));
  }
  return map;
}

export function canAccessChannel(channelId, userId) {
  const ch = db.prepare('SELECT id, type FROM channels WHERE id = ?').get(channelId);
  if (!ch) return false;
  if (ch.type === 'public') return true;
  const member = db
    .prepare('SELECT 1 FROM channel_members WHERE channel_id = ? AND user_id = ?')
    .get(channelId, userId);
  return Boolean(member);
}

export function enrichMessage(row, usersMap = getUsersMap()) {
  if (!row) return null;
  const reactionsRows = db
    .prepare('SELECT emoji, user_id FROM message_reactions WHERE message_id = ?')
    .all(row.id);

  const groupedMap = new Map();
  for (const r of reactionsRows) {
    if (!groupedMap.has(r.emoji)) {
      groupedMap.set(r.emoji, []);
    }
    groupedMap.get(r.emoji).push(r.user_id);
  }
  const reactions = Array.from(groupedMap.entries()).map(([emoji, userIds]) => ({
    emoji,
    userIds,
    count: userIds.length,
  }));

  const replies = db
    .prepare(
      'SELECT user_id, created_at FROM messages WHERE parent_id = ? ORDER BY created_at ASC'
    )
    .all(row.id);

  const replyAuthorIds = [...new Set(replies.map((r) => r.user_id))];
  const replyAuthors = replyAuthorIds
    .map((uid) => usersMap.get(uid))
    .filter(Boolean)
    .slice(0, 4);

  let attachments = [];
  try {
    attachments = JSON.parse(row.attachments || '[]');
  } catch {
    attachments = [];
  }

  let metadata = null;
  if (row.metadata) {
    try {
      metadata = JSON.parse(row.metadata);
    } catch {
      metadata = null;
    }
  }

  return {
    id: row.id,
    channelId: row.channel_id,
    userId: row.user_id,
    user: usersMap.get(row.user_id) || null,
    parentId: row.parent_id,
    content: row.content,
    kind: row.kind,
    metadata,
    attachments,
    isPinned: Boolean(row.is_pinned),
    editedAt: row.edited_at,
    createdAt: row.created_at,
    reactions,
    replyCount: replies.length,
    lastReplyAt: replies.length > 0 ? replies[replies.length - 1].created_at : null,
    replyAuthors,
  };
}

export function getChannelsForUser(userId) {
  const usersMap = getUsersMap();
  const rows = db
    .prepare(`
      SELECT DISTINCT c.*, cm.last_read_at
      FROM channels c
      LEFT JOIN channel_members cm ON cm.channel_id = c.id AND cm.user_id = ?
      WHERE c.type = 'public' OR cm.user_id = ?
      ORDER BY c.type ASC, c.name ASC
    `)
    .all(userId, userId);

  return rows.map((c) => {
    const memberRows = db
      .prepare('SELECT user_id FROM channel_members WHERE channel_id = ?')
      .all(c.id);
    const memberIds = memberRows.map((m) => m.user_id);

    const lastMsg = db
      .prepare(
        'SELECT content, created_at, user_id FROM messages WHERE channel_id = ? AND parent_id IS NULL ORDER BY created_at DESC LIMIT 1'
      )
      .get(c.id);

    const lastRead = c.last_read_at || '1970-01-01T00:00:00.000Z';
    const unreadRow = db
      .prepare(
        'SELECT COUNT(*) as count FROM messages WHERE channel_id = ? AND parent_id IS NULL AND created_at > ? AND user_id != ?'
      )
      .get(c.id, lastRead, userId);

    let otherUser = null;
    let displayName = c.name;
    if (c.type === 'dm') {
      const otherId = memberIds.find((id) => id !== userId) || userId;
      otherUser = usersMap.get(otherId) || null;
      displayName = otherUser ? otherUser.name : 'Direct Message';
    }

    return {
      id: c.id,
      name: c.name,
      displayName,
      description: c.description,
      type: c.type,
      createdBy: c.created_by,
      createdAt: c.created_at,
      memberIds,
      memberCount: memberIds.length,
      otherUser,
      unreadCount: unreadRow?.count || 0,
      lastMessageAt: lastMsg?.created_at || c.created_at,
      lastMessagePreview: lastMsg?.content || '',
    };
  });
}

export function enrichTask(row, usersMap = getUsersMap()) {
  if (!row) return null;
  let tags = [];
  try {
    tags = JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  const timeRow = db
    .prepare(
      'SELECT COALESCE(SUM(duration_seconds), 0) as total FROM time_entries WHERE task_id = ?'
    )
    .get(row.id);

  return {
    id: row.id,
    key: row.key,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeId: row.assignee_id,
    assignee: row.assignee_id ? usersMap.get(row.assignee_id) || null : null,
    reporterId: row.reporter_id,
    reporter: usersMap.get(row.reporter_id) || null,
    channelId: row.channel_id,
    tags,
    estimateHours: row.estimate_hours,
    dueDate: row.due_date,
    position: row.position,
    loggedSeconds: timeRow?.total || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function nextTaskKey() {
  const rows = db.prepare('SELECT key FROM tasks').all();
  let maxNum = 0;
  for (const r of rows) {
    const match = /^DYN-(\d+)$/.exec(r.key);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `DYN-${maxNum + 1}`;
}

export function statusLabel(status) {
  const map = {
    backlog: 'Backlog',
    todo: 'To Do',
    in_progress: 'In Progress',
    review: 'In Review',
    done: 'Done',
  };
  return map[status] || status;
}
