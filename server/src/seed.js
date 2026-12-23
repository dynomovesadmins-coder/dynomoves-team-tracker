import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { db } from './db.js';

const AVATAR_COLORS = [
  '#6366f1',
  '#ec4899',
  '#14b8a6',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#10b981',
  '#f43f5e',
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

export function seedDatabase() {
  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existing.count > 0) return;

  const now = Date.now();
  const iso = (offsetMs) => new Date(now + offsetMs).toISOString();
  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(now - 86400000).toISOString().slice(0, 10);

  const hash = bcrypt.hashSync('password123', 10);

  const users = [
    {
      id: 'u-alex',
      name: 'Alex Rivera',
      email: 'alex@dynomoves.io',
      role: 'Admin',
      title: 'Founder & Ops Lead',
      avatar_color: '#6366f1',
      avatar_initials: 'AR',
      presence: 'online',
      status_emoji: '🚀',
      status_text: 'Shipping Sprint 14',
    },
    {
      id: 'u-maya',
      name: 'Maya Chen',
      email: 'maya@dynomoves.io',
      role: 'Lead',
      title: 'Staff Frontend Engineer',
      avatar_color: '#ec4899',
      avatar_initials: 'MC',
      presence: 'online',
      status_emoji: '⚡',
      status_text: 'Polishing real-time UI',
    },
    {
      id: 'u-jordan',
      name: 'Jordan Patel',
      email: 'jordan@dynomoves.io',
      role: 'Member',
      title: 'Backend & Systems',
      avatar_color: '#14b8a6',
      avatar_initials: 'JP',
      presence: 'busy',
      status_emoji: '🎧',
      status_text: 'Deep focus — API perf',
    },
    {
      id: 'u-sofia',
      name: 'Sofia Morales',
      email: 'sofia@dynomoves.io',
      role: 'Member',
      title: 'Product Designer',
      avatar_color: '#f59e0b',
      avatar_initials: 'SM',
      presence: 'online',
      status_emoji: '🎨',
      status_text: 'Design system review',
    },
    {
      id: 'u-liam',
      name: 'Liam Brooks',
      email: 'liam@dynomoves.io',
      role: 'Member',
      title: 'Growth & Logistics',
      avatar_color: '#8b5cf6',
      avatar_initials: 'LB',
      presence: 'away',
      status_emoji: '☕',
      status_text: 'Client sync shortly',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, title, avatar_color, avatar_initials, presence, status_emoji, status_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of users) {
    insertUser.run(
      u.id,
      u.name,
      u.email,
      hash,
      u.role,
      u.title,
      u.avatar_color,
      u.avatar_initials,
      u.presence,
      u.status_emoji,
      u.status_text,
      iso(-86400000 * 30)
    );
  }

  const channels = [
    {
      id: 'ch-general',
      name: 'general',
      description: 'Company-wide updates, wins, and DynoMoves alignment',
      type: 'public',
      created_by: 'u-alex',
    },
    {
      id: 'ch-engineering',
      name: 'engineering',
      description: 'Architecture, code reviews, deployments, and performance',
      type: 'public',
      created_by: 'u-maya',
    },
    {
      id: 'ch-design',
      name: 'design-studio',
      description: 'UI tokens, prototypes, and product design critiques',
      type: 'public',
      created_by: 'u-sofia',
    },
    {
      id: 'ch-standups',
      name: 'daily-standups',
      description: 'Automated daily check-ins, priorities, and blockers',
      type: 'public',
      created_by: 'u-alex',
    },
    {
      id: 'ch-sprint',
      name: 'sprint-tracker',
      description: 'Live task broadcasts, milestones, and sprint progress',
      type: 'public',
      created_by: 'u-alex',
    },
    {
      id: 'ch-leadership',
      name: 'leadership',
      description: 'Private planning, quarterly OKRs, and ops strategy',
      type: 'private',
      created_by: 'u-alex',
    },
    {
      id: 'dm-alex-maya',
      name: 'dm-alex-maya',
      description: 'Direct message',
      type: 'dm',
      created_by: 'u-alex',
    },
    {
      id: 'dm-alex-sofia',
      name: 'dm-alex-sofia',
      description: 'Direct message',
      type: 'dm',
      created_by: 'u-alex',
    },
  ];

  const insertChannel = db.prepare(`
    INSERT INTO channels (id, name, description, type, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertMember = db.prepare(`
    INSERT INTO channel_members (channel_id, user_id, last_read_at)
    VALUES (?, ?, ?)
  `);

  for (const ch of channels) {
    insertChannel.run(ch.id, ch.name, ch.description, ch.type, ch.created_by, iso(-86400000 * 20));
    if (ch.type === 'public') {
      for (const u of users) {
        insertMember.run(ch.id, u.id, iso(-3600000));
      }
    } else if (ch.id === 'ch-leadership') {
      insertMember.run(ch.id, 'u-alex', iso(-3600000));
      insertMember.run(ch.id, 'u-maya', iso(-3600000));
    } else if (ch.id === 'dm-alex-maya') {
      insertMember.run(ch.id, 'u-alex', iso(-1800000));
      insertMember.run(ch.id, 'u-maya', iso(-1800000));
    } else if (ch.id === 'dm-alex-sofia') {
      insertMember.run(ch.id, 'u-alex', iso(-1800000));
      insertMember.run(ch.id, 'u-sofia', iso(-1800000));
    }
  }

  const insertMsg = db.prepare(`
    INSERT INTO messages (id, channel_id, user_id, parent_id, content, kind, metadata, attachments, is_pinned, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertReaction = db.prepare(`
    INSERT INTO message_reactions (id, message_id, user_id, emoji)
    VALUES (?, ?, ?, ?)
  `);

  // #general messages
  insertMsg.run(
    'm-gen-1',
    'ch-general',
    'u-alex',
    null,
    'Welcome to **DynoMoves Team Tracker**! 🎉 All channels, Sprint 14 tasks, daily check-ins, and live time tracking now live under one roof. Drop your morning check-in in #daily-standups whenever you clock in.',
    'text',
    null,
    '[]',
    1,
    iso(-3600000 * 6)
  );
  insertMsg.run(
    'm-gen-2',
    'ch-general',
    'u-maya',
    null,
    'Just pushed the new real-time Socket.IO sync for messaging + task status broadcasts. Latency is under 30ms locally — give it a spin and drop feedback in thread!',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 3)
  );
  // Thread replies on m-gen-2
  insertMsg.run(
    'm-gen-2-r1',
    'ch-general',
    'u-sofia',
    'm-gen-2',
    'Tested it across two windows — typing indicators and reactions feel super crisp! 🔥',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 2.5)
  );
  insertMsg.run(
    'm-gen-2-r2',
    'ch-general',
    'u-jordan',
    'm-gen-2',
    'Confirmed SQLite WAL mode is handling concurrent writes cleanly with zero lock contention.',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 2.2)
  );
  insertMsg.run(
    'm-gen-3',
    'ch-general',
    'u-liam',
    null,
    'Quick heads up: Fleet onboarding demo with Northstar Logistics is set for Thursday 2:00 PM. Let us get DYN-102 and DYN-103 into Review by tomorrow!',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 1.1)
  );

  // Reactions
  insertReaction.run(uuid(), 'm-gen-1', 'u-maya', '🚀');
  insertReaction.run(uuid(), 'm-gen-1', 'u-sofia', '🚀');
  insertReaction.run(uuid(), 'm-gen-1', 'u-jordan', '🔥');
  insertReaction.run(uuid(), 'm-gen-2', 'u-alex', '⚡');
  insertReaction.run(uuid(), 'm-gen-2', 'u-sofia', '🎉');
  insertReaction.run(uuid(), 'm-gen-3', 'u-alex', '👍');

  // #engineering messages
  insertMsg.run(
    'm-eng-1',
    'ch-engineering',
    'u-jordan',
    null,
    'Refactored the WebSocket presence heartbeat so users automatically transition to online/offline across multiple tabs without flickering.',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 4)
  );
  insertMsg.run(
    'm-eng-2',
    'ch-engineering',
    'u-maya',
    null,
    'Love that. Also wired `Cmd/Ctrl + K` global search across channels, messages, teammates, and tasks.',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 1.8)
  );
  insertReaction.run(uuid(), 'm-eng-1', 'u-maya', '🙌');
  insertReaction.run(uuid(), 'm-eng-2', 'u-jordan', '🔥');

  // #design-studio messages
  insertMsg.run(
    'm-des-1',
    'ch-design',
    'u-sofia',
    null,
    'Updated the dark/light surface elevation palette so the sidebar, message stream, and Kanban board share consistent contrast ratios and hairline borders.',
    'text',
    null,
    '[]',
    1,
    iso(-3600000 * 5)
  );
  insertReaction.run(uuid(), 'm-des-1', 'u-alex', '✨');
  insertReaction.run(uuid(), 'm-des-1', 'u-maya', '💜');

  // DM messages
  insertMsg.run(
    'm-dm-1',
    'dm-alex-maya',
    'u-maya',
    null,
    'Hey Alex! Sprint 14 board is looking super clean. Want me to tackle DYN-104 right after the timer widget?',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 1.5)
  );
  insertMsg.run(
    'm-dm-2',
    'dm-alex-maya',
    'u-alex',
    null,
    'Yes please! Let us keep momentum high before Thursday’s demo.',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 1.2)
  );
  insertMsg.run(
    'm-dm-3',
    'dm-alex-sofia',
    'u-sofia',
    null,
    'Shared the updated DynoMoves wordmark and priority badge colors in #design-studio!',
    'text',
    null,
    '[]',
    0,
    iso(-3600000 * 2)
  );

  // Tasks
  const tasks = [
    {
      id: 't-101',
      key: 'DYN-101',
      title: 'Real-time WebSocket presence & typing indicators',
      description: 'Show live online/away/busy dots and per-channel typing indicators over Socket.IO.',
      status: 'done',
      priority: 'high',
      assignee_id: 'u-maya',
      reporter_id: 'u-alex',
      channel_id: 'ch-engineering',
      tags: ['frontend', 'realtime'],
      estimate_hours: 6,
      due_date: yesterdayStr,
      position: 0,
    },
    {
      id: 't-102',
      key: 'DYN-102',
      title: 'Fleet dispatch webhook retry queue',
      description: 'Ensure transient carrier webhook failures retry with exponential backoff and alert #engineering.',
      status: 'in_progress',
      priority: 'urgent',
      assignee_id: 'u-jordan',
      reporter_id: 'u-alex',
      channel_id: 'ch-engineering',
      tags: ['backend', 'reliability'],
      estimate_hours: 8,
      due_date: todayStr,
      position: 0,
    },
    {
      id: 't-103',
      key: 'DYN-103',
      title: 'Interactive onboarding checklist for Northstar Logistics',
      description: 'Guided setup flow with team invite links and route template import.',
      status: 'review',
      priority: 'high',
      assignee_id: 'u-sofia',
      reporter_id: 'u-liam',
      channel_id: 'ch-design',
      tags: ['design', 'growth'],
      estimate_hours: 5,
      due_date: todayStr,
      position: 0,
    },
    {
      id: 't-104',
      key: 'DYN-104',
      title: 'Export weekly team timesheets to CSV',
      description: 'Allow leads to download billable hours and per-task breakdowns from the Time Tracker view.',
      status: 'todo',
      priority: 'medium',
      assignee_id: 'u-maya',
      reporter_id: 'u-alex',
      channel_id: 'ch-sprint',
      tags: ['analytics', 'timesheets'],
      estimate_hours: 4,
      due_date: iso(86400000 * 3).slice(0, 10),
      position: 0,
    },
    {
      id: 't-105',
      key: 'DYN-105',
      title: 'Mobile-responsive channel switcher & drawer',
      description: 'Refine compact layouts for field ops teammates checking in from tablets and phones.',
      status: 'in_progress',
      priority: 'medium',
      assignee_id: 'u-sofia',
      reporter_id: 'u-maya',
      channel_id: 'ch-design',
      tags: ['ui', 'mobile'],
      estimate_hours: 6,
      due_date: iso(86400000 * 2).slice(0, 10),
      position: 1,
    },
    {
      id: 't-106',
      key: 'DYN-106',
      title: 'Automated daily standup digest reminder',
      description: 'Highlight teammates who have not yet posted their morning check-in by 10:00 AM.',
      status: 'todo',
      priority: 'low',
      assignee_id: 'u-alex',
      reporter_id: 'u-alex',
      channel_id: 'ch-standups',
      tags: ['ops', 'automation'],
      estimate_hours: 3,
      due_date: iso(86400000 * 5).slice(0, 10),
      position: 1,
    },
    {
      id: 't-107',
      key: 'DYN-107',
      title: 'Q1 partner SLA metrics dashboard',
      description: 'Aggregate carrier response times and delivery accuracy for quarterly review.',
      status: 'backlog',
      priority: 'medium',
      assignee_id: 'u-liam',
      reporter_id: 'u-alex',
      channel_id: 'ch-general',
      tags: ['metrics', 'ops'],
      estimate_hours: 10,
      due_date: iso(86400000 * 10).slice(0, 10),
      position: 0,
    },
    {
      id: 't-108',
      key: 'DYN-108',
      title: 'Keyboard shortcuts & Command Palette (Ctrl+K)',
      description: 'Instant jump to channels, DMs, tasks, and quick actions from anywhere in DynoMoves.',
      status: 'done',
      priority: 'medium',
      assignee_id: 'u-maya',
      reporter_id: 'u-sofia',
      channel_id: 'ch-sprint',
      tags: ['ux', 'productivity'],
      estimate_hours: 4,
      due_date: yesterdayStr,
      position: 1,
    },
  ];

  const insertTask = db.prepare(`
    INSERT INTO tasks (id, key, title, description, status, priority, assignee_id, reporter_id, channel_id, tags, estimate_hours, due_date, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const t of tasks) {
    insertTask.run(
      t.id,
      t.key,
      t.title,
      t.description,
      t.status,
      t.priority,
      t.assignee_id,
      t.reporter_id,
      t.channel_id,
      JSON.stringify(t.tags),
      t.estimate_hours,
      t.due_date,
      t.position,
      iso(-86400000 * 3),
      iso(-3600000 * 2)
    );
  }

  // Task update message in #sprint-tracker
  insertMsg.run(
    'm-spr-1',
    'ch-sprint',
    'u-maya',
    null,
    'Moved **DYN-101** — Real-time WebSocket presence & typing indicators to **Done**',
    'task_update',
    JSON.stringify({ taskId: 't-101', taskKey: 'DYN-101', status: 'done', priority: 'high' }),
    '[]',
    0,
    iso(-3600000 * 3.5)
  );
  insertMsg.run(
    'm-spr-2',
    'ch-sprint',
    'u-sofia',
    null,
    'Moved **DYN-103** — Interactive onboarding checklist for Northstar Logistics to **Review**',
    'task_update',
    JSON.stringify({ taskId: 't-103', taskKey: 'DYN-103', status: 'review', priority: 'high' }),
    '[]',
    0,
    iso(-3600000 * 1.4)
  );

  // Attendance sessions
  const insertAtt = db.prepare(`
    INSERT INTO attendance_sessions (id, user_id, clock_in, clock_out, note, date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertAtt.run('att-1', 'u-alex', iso(-3600000 * 4.5), null, 'HQ — Sprint 14 coordination', todayStr);
  insertAtt.run('att-2', 'u-maya', iso(-3600000 * 5.0), null, 'Remote — Frontend sprint', todayStr);
  insertAtt.run('att-3', 'u-jordan', iso(-3600000 * 4.0), null, 'Remote — Webhook reliability', todayStr);
  insertAtt.run('att-4', 'u-sofia', iso(-3600000 * 3.5), null, 'Studio — Design review', todayStr);
  insertAtt.run('att-5', 'u-liam', iso(-3600000 * 6.0), iso(-3600000 * 1.0), 'Morning partner prep', todayStr);

  // Standups
  const insertStandup = db.prepare(`
    INSERT INTO standups (id, user_id, date, mood, yesterday, today, blockers, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertStandup.run(
    'st-1',
    'u-maya',
    todayStr,
    'energized',
    'Shipped Socket.IO presence & typing indicators (DYN-101) and Cmd+K palette (DYN-108).',
    'Starting CSV timesheet export (DYN-104) and reviewing Sofia’s mobile drawer specs.',
    'None — smooth sailing!',
    iso(-3600000 * 4.2)
  );
  insertStandup.run(
    'st-2',
    'u-jordan',
    todayStr,
    'focused',
    'Benchmarked SQLite WAL concurrent write throughput and tuned socket room joins.',
    'Finishing webhook exponential backoff queue (DYN-102) with integration tests.',
    'Waiting on sandbox credentials from Northstar staging.',
    iso(-3600000 * 3.8)
  );
  insertStandup.run(
    'st-3',
    'u-sofia',
    todayStr,
    'energized',
    'Wrapped onboarding checklist flow for Northstar (DYN-103) and handed off tokens.',
    'Refining responsive channel drawer (DYN-105) and prepping demo slides.',
    '',
    iso(-3600000 * 3.1)
  );

  // Broadcast standup in #daily-standups
  insertMsg.run(
    'm-std-1',
    'ch-standups',
    'u-maya',
    null,
    'Posted daily check-in (⚡ Energized)',
    'standup',
    JSON.stringify({
      mood: 'energized',
      yesterday: 'Shipped Socket.IO presence & typing indicators (DYN-101) and Cmd+K palette (DYN-108).',
      today: 'Starting CSV timesheet export (DYN-104) and reviewing Sofia’s mobile drawer specs.',
      blockers: 'None — smooth sailing!',
    }),
    '[]',
    0,
    iso(-3600000 * 4.2)
  );

  // Time tracking entries
  const insertTime = db.prepare(`
    INSERT INTO time_entries (id, user_id, task_id, description, started_at, ended_at, duration_seconds, billable, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertTime.run(
    'te-1',
    'u-maya',
    't-101',
    'Socket.IO presence & typing indicator hooks',
    iso(-86400000 - 3600000 * 5),
    iso(-86400000 - 3600000 * 1.5),
    12600,
    1,
    iso(-86400000 - 3600000 * 5)
  );
  insertTime.run(
    'te-2',
    'u-jordan',
    't-102',
    'Webhook retry queue worker & dead-letter table',
    iso(-3600000 * 3.5),
    iso(-3600000 * 1.0),
    9000,
    1,
    iso(-3600000 * 3.5)
  );
  insertTime.run(
    'te-3',
    'u-sofia',
    't-103',
    'Northstar interactive onboarding flow & Figma handoff',
    iso(-3600000 * 4.2),
    iso(-3600000 * 1.4),
    10080,
    1,
    iso(-3600000 * 4.2)
  );
  insertTime.run(
    'te-4',
    'u-alex',
    't-106',
    'Sprint 14 roadmap review & Northstar call prep',
    iso(-3600000 * 2.5),
    iso(-3600000 * 1.0),
    5400,
    0,
    iso(-3600000 * 2.5)
  );
  insertTime.run(
    'te-5',
    'u-liam',
    't-107',
    'Partner SLA spreadsheet aggregation',
    iso(-86400000 - 3600000 * 4),
    iso(-86400000 - 3600000 * 1.8),
    7920,
    1,
    iso(-86400000 - 3600000 * 4)
  );
  insertTime.run(
    'te-6',
    'u-maya',
    't-108',
    'Global Command Palette & shortcut listeners',
    iso(-3600000 * 3.0),
    iso(-3600000 * 0.8),
    7920,
    1,
    iso(-3600000 * 3.0)
  );
}
