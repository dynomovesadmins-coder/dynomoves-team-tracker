import { db } from './db.js';

const AVATAR_COLORS = [
  '#59B347',
  '#8DC440',
  '#2E7D32',
  '#0284C7',
  '#D97706',
  '#0D9488',
  '#4F46E5',
  '#DB2777',
];

export function pickAvatarColor(seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function getInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

/**
 * Ensures the 3 core default channels exist on a fresh installation.
 * Does NOT insert any fake/demo users, messages, tasks, attendance, or time logs.
 */
export function bootstrapWorkspace() {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM channels').get();
  if (countRow.count > 0) return;

  const now = new Date().toISOString();
  const starterChannels = [
    {
      id: 'ch-general',
      name: 'general',
      description: 'Team-wide announcements and general discussion',
      type: 'public',
    },
    {
      id: 'ch-standups',
      name: 'daily-standups',
      description: 'Daily check-ins, priorities, and blockers',
      type: 'public',
    },
    {
      id: 'ch-sprint',
      name: 'sprint-tracker',
      description: 'Task status updates and milestone progress',
      type: 'public',
    },
  ];

  const insertChannel = db.prepare(`
    INSERT OR IGNORE INTO channels (id, name, description, type, created_by, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `);

  for (const ch of starterChannels) {
    insertChannel.run(ch.id, ch.name, ch.description, ch.type, now);
  }
}
