import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const defaultDataDir = path.resolve(__dirname, '../data');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : defaultDataDir;
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const defaultUploadsDir = process.env.DATA_DIR
  ? path.join(dataDir, 'uploads')
  : path.resolve(__dirname, '../uploads');
export const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : defaultUploadsDir;
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'dynomoves.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const SUPER_ADMIN_PHONE_DIGITS = String(
  process.env.ADMIN_PHONE || '917899375617'
).replace(/\D/g, '');

export function phoneDigits(raw) {
  return String(raw || '').replace(/\D/g, '');
}

export function isSuperAdminPhone(raw) {
  return phoneDigits(raw) === SUPER_ADMIN_PHONE_DIGITS;
}

export function findUserByPhone(raw) {
  const normalized = normalizePhone(raw);
  if (!normalized) return null;
  let row = db.prepare('SELECT * FROM users WHERE phone = ?').get(normalized);
  if (row) return row;
  // Also match regardless of leading '+' (e.g., 917899375617 vs +917899375617)
  const digits = phoneDigits(raw);
  const all = db.prepare('SELECT * FROM users').all();
  return all.find((u) => phoneDigits(u.phone) === digits) || null;
}

export function enforceSingleAdmin() {
  const users = db.prepare('SELECT id, phone, role FROM users').all();
  for (const u of users) {
    const shouldBeAdmin = isSuperAdminPhone(u.phone);
    if (shouldBeAdmin && u.role !== 'Admin') {
      db.prepare("UPDATE users SET role = 'Admin' WHERE id = ?").run(u.id);
    } else if (!shouldBeAdmin && u.role === 'Admin') {
      db.prepare("UPDATE users SET role = 'Member' WHERE id = ?").run(u.id);
    }
  }
}

export function normalizePhone(raw) {
  const str = String(raw || '').trim();
  const hasPlus = str.startsWith('+');
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function isValidPhone(normalized) {
  const digits = normalized.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Member',
      title TEXT NOT NULL DEFAULT 'Team Member',
      avatar_color TEXT NOT NULL,
      avatar_initials TEXT NOT NULL,
      presence TEXT NOT NULL DEFAULT 'offline',
      status_emoji TEXT NOT NULL DEFAULT '',
      status_text TEXT NOT NULL DEFAULT '',
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recovery_codes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'public',
      created_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS channel_members (
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      last_read_at TEXT,
      PRIMARY KEY (channel_id, user_id),
      FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      parent_id TEXT,
      content TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'text',
      metadata TEXT,
      attachments TEXT NOT NULL DEFAULT '[]',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      edited_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES messages(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_messages_parent ON messages(parent_id, created_at);

    CREATE TABLE IF NOT EXISTS message_reactions (
      id TEXT PRIMARY KEY,
      message_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      UNIQUE (message_id, user_id, emoji),
      FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      assignee_id TEXT,
      reporter_id TEXT NOT NULL,
      channel_id TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      estimate_hours REAL NOT NULL DEFAULT 0,
      due_date TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (channel_id) REFERENCES channels(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      clock_in TEXT NOT NULL,
      clock_out TEXT,
      note TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS standups (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      date TEXT NOT NULL,
      mood TEXT NOT NULL DEFAULT 'focused',
      yesterday TEXT NOT NULL,
      today TEXT NOT NULL,
      blockers TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      task_id TEXT,
      description TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      billable INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );
  `);

  // Safe migration for existing databases created prior to must_change_password
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('must_change_password')) {
    db.exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;');
  }

  // Strictly enforce that only SUPER_ADMIN_PHONE_DIGITS has Admin role
  enforceSingleAdmin();
}

export function sanitizeUser(row) {
  if (!row) return null;
  const effectiveRole = isSuperAdminPhone(row.phone)
    ? 'Admin'
    : row.role === 'Admin'
    ? 'Member'
    : row.role;
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    role: effectiveRole,
    title: row.title,
    avatarColor: row.avatar_color,
    avatarInitials: row.avatar_initials,
    presence: row.presence,
    statusEmoji: row.status_emoji,
    statusText: row.status_text,
    mustChangePassword: Boolean(row.must_change_password),
    createdAt: row.created_at,
  };
}
