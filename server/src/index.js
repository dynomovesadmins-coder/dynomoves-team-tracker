import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { v4 as uuid } from 'uuid';
import { Server } from 'socket.io';

import {
  db,
  findUserByPhone,
  initSchema,
  isSuperAdminPhone,
  isValidPhone,
  normalizePhone,
  sanitizeUser,
  uploadsDir,
} from './db.js';
import { authMiddleware, signToken, verifyToken } from './auth.js';
import { bootstrapWorkspace, pickAvatarColor, getInitials } from './seed.js';
import {
  canAccessChannel,
  enrichMessage,
  enrichTask,
  getChannelsForUser,
  getUsersMap,
  nextTaskKey,
  statusLabel,
} from './helpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initSchema();
bootstrapWorkspace();

const app = express();
app.set('trust proxy', 1);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

// Production security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));

// Serve uploaded files safely (never execute active content)
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; sandbox");
    next();
  },
  express.static(uploadsDir)
);

// Simple in-memory rate limiter for auth routes
const authAttempts = new Map();
function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 20;

  const entry = authAttempts.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    authAttempts.set(ip, { count: 1, windowStart: now });
    return next();
  }
  entry.count += 1;
  if (entry.count > maxAttempts) {
    return res
      .status(429)
      .json({ error: 'Too many authentication attempts. Please try again in a few minutes.' });
  }
  next();
}

// Multer config with safe file filtering
const BLOCKED_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.svg',
  '.js',
  '.mjs',
  '.cjs',
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.php',
  '.jsp',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeBase = path
      .basename(file.originalname || 'file', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${uuid().slice(0, 8)}-${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
      return cb(new Error(`File type ${ext} is not permitted for security reasons.`));
    }
    cb(null, true);
  },
});

// Track active socket connections per user
const userSockets = new Map();

function broadcastToChannelMembers(channelId, event, payload) {
  const ch = db.prepare('SELECT type FROM channels WHERE id = ?').get(channelId);
  if (!ch) return;
  if (ch.type === 'public') {
    io.emit(event, payload);
    return;
  }
  const members = db
    .prepare('SELECT user_id FROM channel_members WHERE channel_id = ?')
    .all(channelId);
  for (const m of members) {
    io.to(`user:${m.user_id}`).emit(event, payload);
  }
}

function postSystemChannelMessage({ channelId, userId, content, kind = 'text', metadata = null }) {
  if (!channelId) return null;
  const ch = db.prepare('SELECT id FROM channels WHERE id = ?').get(channelId);
  if (!ch) return null;
  const id = uuid();
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO messages (id, channel_id, user_id, parent_id, content, kind, metadata, attachments, is_pinned, created_at)
    VALUES (?, ?, ?, NULL, ?, ?, ?, '[]', 0, ?)
  `).run(
    id,
    channelId,
    userId,
    content,
    kind,
    metadata ? JSON.stringify(metadata) : null,
    createdAt
  );

  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
  const enriched = enrichMessage(row);
  broadcastToChannelMembers(channelId, 'message:new', enriched);
  return enriched;
}

// Socket.IO auth & events
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Unauthorized'));
  const payload = verifyToken(token);
  if (!payload?.sub) return next(new Error('Invalid token'));
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!row) return next(new Error('User not found'));
  socket.userId = row.id;
  socket.userName = row.name;
  next();
});

io.on('connection', (socket) => {
  const uid = socket.userId;
  socket.join(`user:${uid}`);

  if (!userSockets.has(uid)) {
    userSockets.set(uid, new Set());
  }
  userSockets.get(uid).add(socket.id);

  const current = db.prepare('SELECT presence FROM users WHERE id = ?').get(uid);
  if (current && current.presence === 'offline') {
    db.prepare('UPDATE users SET presence = ? WHERE id = ?').run('online', uid);
    const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(uid));
    io.emit('user:updated', updated);
  }

  socket.on('typing:start', ({ channelId }) => {
    if (!channelId || !canAccessChannel(channelId, uid)) return;
    broadcastToChannelMembers(channelId, 'typing:update', {
      channelId,
      userId: uid,
      userName: socket.userName,
      isTyping: true,
    });
  });

  socket.on('typing:stop', ({ channelId }) => {
    if (!channelId || !canAccessChannel(channelId, uid)) return;
    broadcastToChannelMembers(channelId, 'typing:update', {
      channelId,
      userId: uid,
      userName: socket.userName,
      isTyping: false,
    });
  });

  socket.on('disconnect', () => {
    const set = userSockets.get(uid);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        userSockets.delete(uid);
        db.prepare('UPDATE users SET presence = ? WHERE id = ?').run('offline', uid);
        const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(uid));
        if (updated) io.emit('user:updated', updated);
      }
    }
  });
});

// ==================== HEALTH & AUTH ROUTES ====================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'dynomoves-team-tracker', time: new Date().toISOString() });
});

app.get('/api/auth/status', (_req, res) => {
  const row = db.prepare('SELECT COUNT(*) as count FROM users').get();
  res.json({ initialized: row.count > 0 });
});

app.post('/api/auth/register', authRateLimit, (req, res) => {
  const { name, phone, password, title } = req.body || {};
  const normalizedPhone = normalizePhone(phone);

  if (!name?.trim() || name.trim().length < 2) {
    return res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
  }
  if (!isValidPhone(normalizedPhone)) {
    return res.status(400).json({ error: 'Please enter a valid phone number (7–15 digits).' });
  }
  if (!password || String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const exists = findUserByPhone(normalizedPhone);
  if (exists) {
    return res.status(409).json({ error: 'An account with this phone number already exists.' });
  }

  const assignedRole = isSuperAdminPhone(normalizedPhone) ? 'Admin' : 'Member';

  const id = `u-${uuid().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const hash = bcrypt.hashSync(String(password), 12);
  const avatarColor = pickAvatarColor(normalizedPhone);
  const avatarInitials = getInitials(name);

  db.prepare(`
    INSERT INTO users (id, name, phone, password_hash, role, title, avatar_color, avatar_initials, presence, status_emoji, status_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'online', '', '', ?)
  `).run(
    id,
    name.trim(),
    normalizedPhone,
    hash,
    assignedRole,
    title?.trim() || (assignedRole === 'Admin' ? 'Workspace Admin' : 'Team Member'),
    avatarColor,
    avatarInitials,
    createdAt
  );

  // Auto-join all public channels
  const publicChannels = db.prepare("SELECT id FROM channels WHERE type = 'public'").all();
  const addMember = db.prepare(
    'INSERT OR IGNORE INTO channel_members (channel_id, user_id, last_read_at) VALUES (?, ?, ?)'
  );
  for (const ch of publicChannels) {
    addMember.run(ch.id, id, createdAt);
  }

  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  const token = signToken(id);
  io.emit('user:joined', user);

  // Generate initial emergency recovery codes for the first Workspace Admin
  let initialRecoveryCodes = null;
  if (assignedRole === 'Admin') {
    initialRecoveryCodes = generateRecoveryCodesForUser(id);
  }

  postSystemChannelMessage({
    channelId: 'ch-general',
    userId: id,
    content: `Joined the workspace as *${user.title}*.`,
    kind: 'system',
  });

  res.status(201).json({ token, user, initialRecoveryCodes });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { phone, password } = req.body || {};
  const normalizedPhone = normalizePhone(phone);

  if (!normalizedPhone || !password) {
    return res.status(400).json({ error: 'Phone number and password are required.' });
  }

  const row = findUserByPhone(normalizedPhone);
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Invalid phone number or password.' });
  }

  db.prepare("UPDATE users SET presence = 'online' WHERE id = ?").run(row.id);
  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id));
  const token = signToken(row.id);
  io.emit('user:updated', user);

  res.json({ token, user });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ==================== PASSWORD RECOVERY & SECURITY ====================

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomGroup(len) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function generateRecoveryCodesForUser(userId, count = 6) {
  db.prepare('DELETE FROM recovery_codes WHERE user_id = ?').run(userId);
  const insert = db.prepare(`
    INSERT INTO recovery_codes (id, user_id, code_hash, used_at, created_at)
    VALUES (?, ?, ?, NULL, ?)
  `);
  const now = new Date().toISOString();
  const plainCodes = [];
  for (let i = 0; i < count; i++) {
    const code = `DYN-${randomGroup(4)}-${randomGroup(4)}`;
    plainCodes.push(code);
    insert.run(uuid(), userId, bcrypt.hashSync(code, 10), now);
  }
  return plainCodes;
}

function broadcastResetRequestsToAdmins(requesterName = null) {
  const admins = db.prepare("SELECT id, phone FROM users WHERE role = 'Admin'").all();
  for (const a of admins) {
    if (isSuperAdminPhone(a.phone)) {
      io.to(`user:${a.id}`).emit('reset-requests:updated', { requesterName });
    }
  }
}

app.post('/api/auth/forgot-password', authRateLimit, (req, res) => {
  const normalizedPhone = normalizePhone(req.body?.phone);
  if (!isValidPhone(normalizedPhone)) {
    return res.status(400).json({ error: 'Please enter a valid phone number.' });
  }

  const user = findUserByPhone(normalizedPhone);
  if (user) {
    const existing = db
      .prepare("SELECT id FROM password_reset_requests WHERE user_id = ? AND status = 'pending'")
      .get(user.id);
    const now = new Date().toISOString();
    if (existing) {
      db.prepare('UPDATE password_reset_requests SET created_at = ? WHERE id = ?').run(
        now,
        existing.id
      );
    } else {
      db.prepare(`
        INSERT INTO password_reset_requests (id, user_id, status, created_at)
        VALUES (?, ?, 'pending', ?)
      `).run(uuid(), user.id, now);
    }
    broadcastResetRequestsToAdmins(user.name);
  }

  // Always return generic response to prevent phone enumeration
  res.json({
    ok: true,
    message:
      'If an account exists for that phone number, the Workspace Admin has been notified to issue your reset password.',
  });
});

app.post('/api/auth/recover-with-code', authRateLimit, (req, res) => {
  const { phone, recoveryCode, newPassword } = req.body || {};
  const normalizedPhone = normalizePhone(phone);
  const normalizedCode = String(recoveryCode || '')
    .trim()
    .toUpperCase();

  if (!isValidPhone(normalizedPhone) || !normalizedCode) {
    return res.status(400).json({ error: 'Phone number and recovery code are required.' });
  }
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const userRow = findUserByPhone(normalizedPhone);
  if (!userRow || !isSuperAdminPhone(userRow.phone)) {
    return res.status(401).json({ error: 'Invalid phone number or recovery code.' });
  }

  const unusedCodes = db
    .prepare('SELECT * FROM recovery_codes WHERE user_id = ? AND used_at IS NULL')
    .all(userRow.id);

  let matched = null;
  for (const rc of unusedCodes) {
    if (bcrypt.compareSync(normalizedCode, rc.code_hash)) {
      matched = rc;
      break;
    }
  }

  if (!matched) {
    return res.status(401).json({ error: 'Invalid or already used recovery code.' });
  }

  const now = new Date().toISOString();
  const newHash = bcrypt.hashSync(String(newPassword), 12);

  db.prepare('UPDATE recovery_codes SET used_at = ? WHERE id = ?').run(now, matched.id);
  db.prepare(
    "UPDATE users SET password_hash = ?, must_change_password = 0, presence = 'online' WHERE id = ?"
  ).run(newHash, userRow.id);
  db.prepare(
    "UPDATE password_reset_requests SET status = 'resolved', resolved_at = ?, resolved_by = ? WHERE user_id = ? AND status = 'pending'"
  ).run(now, userRow.id, userRow.id);

  broadcastResetRequestsToAdmins();
  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id));
  const token = signToken(userRow.id);
  io.emit('user:updated', user);

  res.json({ token, user });
});

app.post('/api/auth/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!userRow.must_change_password) {
    if (!currentPassword || !bcrypt.compareSync(String(currentPassword), userRow.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
  }

  const newHash = bcrypt.hashSync(String(newPassword), 12);
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(
    newHash,
    req.user.id
  );

  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));
  res.json({ user });
});

app.get('/api/users/me/recovery-codes', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Recovery codes are restricted to the Workspace Admin.' });
  }
  const total = db
    .prepare('SELECT COUNT(*) as count FROM recovery_codes WHERE user_id = ?')
    .get(req.user.id).count;
  const remaining = db
    .prepare('SELECT COUNT(*) as count FROM recovery_codes WHERE user_id = ? AND used_at IS NULL')
    .get(req.user.id).count;
  res.json({ total, remaining });
});

app.post('/api/users/me/recovery-codes/regenerate', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Recovery codes are restricted to the Workspace Admin.' });
  }
  const codes = generateRecoveryCodesForUser(req.user.id, 6);
  res.status(201).json({ codes });
});

app.get('/api/admin/reset-requests', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  const usersMap = getUsersMap();
  const rows = db
    .prepare("SELECT * FROM password_reset_requests WHERE status = 'pending' ORDER BY created_at DESC")
    .all();

  res.json({
    requests: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      user: usersMap.get(r.user_id) || null,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/users/:id/reset-password', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can reset passwords.' });
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const temporaryPassword = `DM-${randomGroup(4)}-${randomGroup(4)}`;
  const hash = bcrypt.hashSync(temporaryPassword, 12);
  const now = new Date().toISOString();

  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(
    hash,
    target.id
  );
  db.prepare(
    "UPDATE password_reset_requests SET status = 'resolved', resolved_at = ?, resolved_by = ? WHERE user_id = ? AND status = 'pending'"
  ).run(now, req.user.id, target.id);

  broadcastResetRequestsToAdmins();
  res.json({
    ok: true,
    user: sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(target.id)),
    temporaryPassword,
  });
});

// ==================== USERS & ADMIN TEAM MANAGEMENT ====================

app.get('/api/users', authMiddleware, (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY name ASC').all();
  res.json({ users: rows.map(sanitizeUser) });
});

// Admin: directly create a team member with phone + password
app.post('/api/users', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can add team members.' });
  }
  const { name, phone, password, title = 'Team Member', role = 'Member' } = req.body || {};
  const normalizedPhone = normalizePhone(phone);
  const allowedRoles = ['Lead', 'Member'];

  if (!name?.trim() || !isValidPhone(normalizedPhone) || !password || String(password).length < 8) {
    return res
      .status(400)
      .json({ error: 'Valid name, phone number, and password (min 8 chars) are required.' });
  }

  const exists = findUserByPhone(normalizedPhone);
  if (exists) {
    return res.status(409).json({ error: 'A member with this phone number already exists.' });
  }

  const id = `u-${uuid().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const hash = bcrypt.hashSync(String(password), 12);
  const finalRole = isSuperAdminPhone(normalizedPhone)
    ? 'Admin'
    : allowedRoles.includes(role)
    ? role
    : 'Member';

  db.prepare(`
    INSERT INTO users (id, name, phone, password_hash, role, title, avatar_color, avatar_initials, presence, status_emoji, status_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'offline', '', '', ?)
  `).run(
    id,
    name.trim(),
    normalizedPhone,
    hash,
    finalRole,
    title.trim() || 'Team Member',
    pickAvatarColor(normalizedPhone),
    getInitials(name),
    createdAt
  );

  const publicChannels = db.prepare("SELECT id FROM channels WHERE type = 'public'").all();
  const addMember = db.prepare(
    'INSERT OR IGNORE INTO channel_members (channel_id, user_id, last_read_at) VALUES (?, ?, ?)'
  );
  for (const ch of publicChannels) {
    addMember.run(ch.id, id, createdAt);
  }

  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  io.emit('user:joined', user);
  res.status(201).json({ user });
});

app.patch('/api/users/me', authMiddleware, (req, res) => {
  const { name, title, presence, statusEmoji, statusText } = req.body || {};
  const allowedPresence = ['online', 'away', 'busy', 'offline'];

  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const nextName = name?.trim() || current.name;
  const nextTitle = title !== undefined ? title.trim() : current.title;
  const nextPresence = allowedPresence.includes(presence) ? presence : current.presence;
  const nextEmoji = statusEmoji !== undefined ? statusEmoji : current.status_emoji;
  const nextStatusText = statusText !== undefined ? statusText : current.status_text;
  const nextInitials = getInitials(nextName);

  db.prepare(`
    UPDATE users
    SET name = ?, title = ?, avatar_initials = ?, presence = ?, status_emoji = ?, status_text = ?
    WHERE id = ?
  `).run(nextName, nextTitle, nextInitials, nextPresence, nextEmoji, nextStatusText, req.user.id);

  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));
  io.emit('user:updated', updated);
  res.json({ user: updated });
});

// Admin: update member role (Admin role is strictly reserved for SUPER_ADMIN_PHONE_DIGITS)
app.patch('/api/users/:id/role', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can change roles.' });
  }
  const { role } = req.body || {};
  if (!['Lead', 'Member'].includes(role)) {
    return res.status(400).json({ error: 'Members can only be assigned Member or Lead role.' });
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (isSuperAdminPhone(target.phone)) {
    return res.status(400).json({ error: 'Workspace Admin role cannot be changed.' });
  }

  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id));
  io.emit('user:updated', updated);
  res.json({ user: updated });
});

// ==================== CHANNELS & DMs ====================

app.get('/api/channels', authMiddleware, (req, res) => {
  const channels = getChannelsForUser(req.user.id);
  res.json({ channels });
});

app.post('/api/channels', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can create channels.' });
  }
  const { name, description = '', type = 'public', memberIds = [] } = req.body || {};
  const slug = (name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 40);

  if (!slug) {
    return res.status(400).json({ error: 'Channel name is required.' });
  }
  const existing = db
    .prepare("SELECT id FROM channels WHERE name = ? AND type != 'dm'")
    .get(slug);
  if (existing) {
    return res.status(409).json({ error: `Channel #${slug} already exists.` });
  }

  const id = `ch-${uuid().slice(0, 8)}`;
  const channelType = type === 'private' ? 'private' : 'public';
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO channels (id, name, description, type, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, slug, description.trim(), channelType, req.user.id, createdAt);

  const insertMember = db.prepare(
    'INSERT OR IGNORE INTO channel_members (channel_id, user_id, last_read_at) VALUES (?, ?, ?)'
  );
  if (channelType === 'public') {
    const allUsers = db.prepare('SELECT id FROM users').all();
    for (const u of allUsers) {
      insertMember.run(id, u.id, createdAt);
    }
  } else {
    const uniqueMembers = new Set([req.user.id, ...memberIds]);
    for (const uid of uniqueMembers) {
      insertMember.run(id, uid, createdAt);
    }
  }

  postSystemChannelMessage({
    channelId: id,
    userId: req.user.id,
    content: `Created #${slug}${description ? ` — ${description.trim()}` : ''}`,
    kind: 'system',
  });

  const channelForCreator = getChannelsForUser(req.user.id).find((c) => c.id === id);
  broadcastToChannelMembers(id, 'channel:created', { channelId: id });
  res.status(201).json({ channel: channelForCreator });
});

app.patch('/api/channels/:id', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can edit channels.' });
  }
  const existing = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!existing || existing.type === 'dm') {
    return res.status(404).json({ error: 'Channel not found.' });
  }

  const { name, description, type, memberIds } = req.body || {};
  let nextName = existing.name;
  if (name !== undefined) {
    const slug = String(name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-\s]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 40);
    if (!slug) {
      return res.status(400).json({ error: 'Channel name cannot be empty.' });
    }
    const conflict = db
      .prepare("SELECT id FROM channels WHERE name = ? AND type != 'dm' AND id != ?")
      .get(slug, existing.id);
    if (conflict) {
      return res.status(409).json({ error: `Channel #${slug} already exists.` });
    }
    nextName = slug;
  }

  const nextDescription =
    description !== undefined ? String(description).trim() : existing.description;
  const nextType =
    existing.id === 'ch-general'
      ? 'public'
      : type === 'private' || type === 'public'
      ? type
      : existing.type;

  db.prepare('UPDATE channels SET name = ?, description = ?, type = ? WHERE id = ?').run(
    nextName,
    nextDescription,
    nextType,
    existing.id
  );

  const now = new Date().toISOString();
  const insertMember = db.prepare(
    'INSERT OR IGNORE INTO channel_members (channel_id, user_id, last_read_at) VALUES (?, ?, ?)'
  );
  if (nextType === 'public') {
    const allUsers = db.prepare('SELECT id FROM users').all();
    for (const u of allUsers) {
      insertMember.run(existing.id, u.id, now);
    }
  } else if (Array.isArray(memberIds)) {
    const keepIds = new Set([req.user.id, ...memberIds]);
    const currentMembers = db
      .prepare('SELECT user_id FROM channel_members WHERE channel_id = ?')
      .all(existing.id);
    for (const m of currentMembers) {
      if (!keepIds.has(m.user_id)) {
        db.prepare('DELETE FROM channel_members WHERE channel_id = ? AND user_id = ?').run(
          existing.id,
          m.user_id
        );
      }
    }
    for (const uid of keepIds) {
      insertMember.run(existing.id, uid, now);
    }
  }

  io.emit('channel:updated', { channelId: existing.id });
  const channel = getChannelsForUser(req.user.id).find((c) => c.id === existing.id);
  res.json({ channel });
});

app.delete('/api/channels/:id', authMiddleware, (req, res) => {
  if (!isSuperAdminPhone(req.user.phone)) {
    return res.status(403).json({ error: 'Only the Workspace Admin can delete channels.' });
  }
  const existing = db.prepare('SELECT * FROM channels WHERE id = ?').get(req.params.id);
  if (!existing || existing.type === 'dm') {
    return res.status(404).json({ error: 'Channel not found.' });
  }
  if (existing.id === 'ch-general') {
    return res.status(400).json({ error: 'The #general channel cannot be deleted.' });
  }
  db.prepare('DELETE FROM channels WHERE id = ?').run(existing.id);
  io.emit('channel:deleted', { channelId: existing.id });
  res.json({ ok: true });
});

app.post('/api/channels/dm', authMiddleware, (req, res) => {
  const { targetUserId } = req.body || {};
  if (!targetUserId) {
    return res.status(400).json({ error: 'targetUserId is required.' });
  }
  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Target user not found.' });
  }

  const existingDms = db.prepare("SELECT id FROM channels WHERE type = 'dm'").all();
  for (const dm of existingDms) {
    const members = db
      .prepare('SELECT user_id FROM channel_members WHERE channel_id = ?')
      .all(dm.id)
      .map((m) => m.user_id);
    if (
      (targetUserId === req.user.id && members.length === 1 && members[0] === req.user.id) ||
      (targetUserId !== req.user.id &&
        members.length === 2 &&
        members.includes(req.user.id) &&
        members.includes(targetUserId))
    ) {
      const channel = getChannelsForUser(req.user.id).find((c) => c.id === dm.id);
      return res.json({ channel });
    }
  }

  const id = `dm-${uuid().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO channels (id, name, description, type, created_by, created_at)
    VALUES (?, ?, 'Direct message', 'dm', ?, ?)
  `).run(id, id, req.user.id, createdAt);

  const insertMember = db.prepare(
    'INSERT OR IGNORE INTO channel_members (channel_id, user_id, last_read_at) VALUES (?, ?, ?)'
  );
  insertMember.run(id, req.user.id, createdAt);
  insertMember.run(id, targetUserId, createdAt);

  io.to(`user:${req.user.id}`).emit('channel:created', { channelId: id });
  io.to(`user:${targetUserId}`).emit('channel:created', { channelId: id });

  const channel = getChannelsForUser(req.user.id).find((c) => c.id === id);
  res.status(201).json({ channel });
});

app.post('/api/channels/:id/read', authMiddleware, (req, res) => {
  if (!canAccessChannel(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied to this channel.' });
  }
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO channel_members (channel_id, user_id, last_read_at)
    VALUES (?, ?, ?)
    ON CONFLICT(channel_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at
  `).run(req.params.id, req.user.id, now);
  res.json({ ok: true, lastReadAt: now });
});

// ==================== UPLOADS & MESSAGES ====================

app.post('/api/uploads', authMiddleware, (req, res) => {
  upload.array('files', 5)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    const files = (req.files || []).map((f) => ({
      id: uuid(),
      name: f.originalname,
      url: `/uploads/${f.filename}`,
      size: f.size,
      mimeType: f.mimetype,
    }));
    res.status(201).json({ files });
  });
});

app.get('/api/channels/:id/messages', authMiddleware, (req, res) => {
  if (!canAccessChannel(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied to this channel.' });
  }
  const usersMap = getUsersMap();
  const rows = db
    .prepare(
      'SELECT * FROM messages WHERE channel_id = ? AND parent_id IS NULL ORDER BY created_at ASC LIMIT 250'
    )
    .all(req.params.id);
  const messages = rows.map((r) => enrichMessage(r, usersMap));
  res.json({ messages });
});

app.get('/api/messages/:id/thread', authMiddleware, (req, res) => {
  const usersMap = getUsersMap();
  const parentRow = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
  if (!parentRow) {
    return res.status(404).json({ error: 'Message not found' });
  }
  if (!canAccessChannel(parentRow.channel_id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const replyRows = db
    .prepare('SELECT * FROM messages WHERE parent_id = ? ORDER BY created_at ASC')
    .all(req.params.id);

  res.json({
    parent: enrichMessage(parentRow, usersMap),
    replies: replyRows.map((r) => enrichMessage(r, usersMap)),
  });
});

app.post('/api/channels/:id/messages', authMiddleware, (req, res) => {
  if (!canAccessChannel(req.params.id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied to this channel.' });
  }
  const { content = '', parentId = null, attachments = [] } = req.body || {};
  if (!content.trim() && (!Array.isArray(attachments) || attachments.length === 0)) {
    return res.status(400).json({ error: 'Message content or attachment is required.' });
  }

  const id = uuid();
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO messages (id, channel_id, user_id, parent_id, content, kind, metadata, attachments, is_pinned, created_at)
    VALUES (?, ?, ?, ?, ?, 'text', NULL, ?, 0, ?)
  `).run(
    id,
    req.params.id,
    req.user.id,
    parentId || null,
    content.trim(),
    JSON.stringify(Array.isArray(attachments) ? attachments : []),
    createdAt
  );

  db.prepare(`
    INSERT INTO channel_members (channel_id, user_id, last_read_at)
    VALUES (?, ?, ?)
    ON CONFLICT(channel_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at
  `).run(req.params.id, req.user.id, createdAt);

  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
  const message = enrichMessage(row);

  if (parentId) {
    const parentRow = db.prepare('SELECT * FROM messages WHERE id = ?').get(parentId);
    const updatedParent = enrichMessage(parentRow);
    broadcastToChannelMembers(req.params.id, 'thread:reply', {
      parentId,
      reply: message,
      parent: updatedParent,
    });
  } else {
    broadcastToChannelMembers(req.params.id, 'message:new', message);
  }

  res.status(201).json({ message });
});

app.patch('/api/messages/:id', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Message not found' });
  if (!canAccessChannel(row.channel_id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const { content, isPinned } = req.body || {};
  if (content !== undefined) {
    if (row.user_id !== req.user.id && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Only the author can edit this message.' });
    }
    if (!content.trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }
    db.prepare('UPDATE messages SET content = ?, edited_at = ? WHERE id = ?').run(
      content.trim(),
      new Date().toISOString(),
      req.params.id
    );
  }

  if (isPinned !== undefined) {
    db.prepare('UPDATE messages SET is_pinned = ? WHERE id = ?').run(
      isPinned ? 1 : 0,
      req.params.id
    );
  }

  const updated = enrichMessage(
    db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id)
  );
  broadcastToChannelMembers(row.channel_id, 'message:updated', updated);
  res.json({ message: updated });
});

app.delete('/api/messages/:id', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Message not found' });
  if (!canAccessChannel(row.channel_id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  if (row.user_id !== req.user.id && req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'You cannot delete this message.' });
  }
  db.prepare('DELETE FROM messages WHERE id = ?').run(req.params.id);
  broadcastToChannelMembers(row.channel_id, 'message:deleted', {
    id: row.id,
    channelId: row.channel_id,
    parentId: row.parent_id,
  });
  res.json({ ok: true });
});

app.post('/api/messages/:id/reactions', authMiddleware, (req, res) => {
  const { emoji } = req.body || {};
  if (!emoji) return res.status(400).json({ error: 'Emoji is required' });
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Message not found' });
  if (!canAccessChannel(row.channel_id, req.user.id)) {
    return res.status(403).json({ error: 'Access denied.' });
  }

  const existing = db
    .prepare('SELECT id FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
    .get(req.params.id, req.user.id, emoji);

  if (existing) {
    db.prepare('DELETE FROM message_reactions WHERE id = ?').run(existing.id);
  } else {
    db.prepare(
      'INSERT INTO message_reactions (id, message_id, user_id, emoji) VALUES (?, ?, ?, ?)'
    ).run(uuid(), req.params.id, req.user.id, emoji);
  }

  const updated = enrichMessage(row);
  broadcastToChannelMembers(row.channel_id, 'message:updated', updated);
  res.json({ message: updated });
});

// ==================== TASKS (KANBAN & SPRINT TRACKER) ====================

app.get('/api/tasks', authMiddleware, (_req, res) => {
  const usersMap = getUsersMap();
  const rows = db.prepare('SELECT * FROM tasks ORDER BY position ASC, created_at DESC').all();
  res.json({ tasks: rows.map((r) => enrichTask(r, usersMap)) });
});

app.post('/api/tasks', authMiddleware, (req, res) => {
  const {
    title,
    description = '',
    status = 'todo',
    priority = 'medium',
    assigneeId = null,
    channelId = 'ch-sprint',
    tags = [],
    estimateHours = 0,
    dueDate = null,
    announce = true,
  } = req.body || {};

  if (!title?.trim()) {
    return res.status(400).json({ error: 'Task title is required.' });
  }

  const id = `t-${uuid().slice(0, 8)}`;
  const key = nextTaskKey();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tasks (id, key, title, description, status, priority, assignee_id, reporter_id, channel_id, tags, estimate_hours, due_date, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    key,
    title.trim(),
    description.trim(),
    status,
    priority,
    assigneeId || null,
    req.user.id,
    channelId || 'ch-sprint',
    JSON.stringify(Array.isArray(tags) ? tags : []),
    Number(estimateHours) || 0,
    dueDate || null,
    now,
    now
  );

  const task = enrichTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));
  io.emit('task:created', task);

  if (announce) {
    postSystemChannelMessage({
      channelId: channelId || 'ch-sprint',
      userId: req.user.id,
      content: `Created **${task.key}** — ${task.title} (${statusLabel(task.status)})`,
      kind: 'task_update',
      metadata: {
        taskId: task.id,
        taskKey: task.key,
        status: task.status,
        priority: task.priority,
      },
    });
  }

  res.status(201).json({ task });
});

app.patch('/api/tasks/:id', authMiddleware, (req, res) => {
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const {
    title,
    description,
    status,
    priority,
    assigneeId,
    channelId,
    tags,
    estimateHours,
    dueDate,
    position,
  } = req.body || {};

  const nextStatus = status !== undefined ? status : existing.status;
  const nextPriority = priority !== undefined ? priority : existing.priority;
  const nextChannelId = channelId !== undefined ? channelId : existing.channel_id;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE tasks
    SET title = ?, description = ?, status = ?, priority = ?, assignee_id = ?, channel_id = ?, tags = ?, estimate_hours = ?, due_date = ?, position = ?, updated_at = ?
    WHERE id = ?
  `).run(
    title !== undefined ? title.trim() : existing.title,
    description !== undefined ? description.trim() : existing.description,
    nextStatus,
    nextPriority,
    assigneeId !== undefined ? assigneeId : existing.assignee_id,
    nextChannelId,
    tags !== undefined ? JSON.stringify(tags) : existing.tags,
    estimateHours !== undefined ? Number(estimateHours) || 0 : existing.estimate_hours,
    dueDate !== undefined ? dueDate : existing.due_date,
    position !== undefined ? position : existing.position,
    now,
    req.params.id
  );

  const task = enrichTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id));
  io.emit('task:updated', task);

  if (status && status !== existing.status) {
    const targetChannel = task.channelId || 'ch-sprint';
    postSystemChannelMessage({
      channelId: targetChannel,
      userId: req.user.id,
      content: `Moved **${task.key}** — ${task.title} to **${statusLabel(task.status)}**`,
      kind: 'task_update',
      metadata: {
        taskId: task.id,
        taskKey: task.key,
        status: task.status,
        priority: task.priority,
      },
    });
  }

  res.json({ task });
});

app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Task not found' });
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  io.emit('task:deleted', { id: req.params.id });
  res.json({ ok: true });
});

// ==================== ATTENDANCE & DAILY STANDUPS ====================

app.get('/api/attendance', authMiddleware, (_req, res) => {
  const usersMap = getUsersMap();
  const rows = db
    .prepare('SELECT * FROM attendance_sessions ORDER BY clock_in DESC LIMIT 60')
    .all();

  const sessions = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    user: usersMap.get(r.user_id) || null,
    clockIn: r.clock_in,
    clockOut: r.clock_out,
    note: r.note,
    date: r.date,
  }));

  res.json({ sessions });
});

app.post('/api/attendance/clock-in', authMiddleware, (req, res) => {
  const active = db
    .prepare('SELECT * FROM attendance_sessions WHERE user_id = ? AND clock_out IS NULL')
    .get(req.user.id);

  if (active) {
    return res.status(400).json({ error: 'You are already clocked in.' });
  }

  const id = `att-${uuid().slice(0, 8)}`;
  const now = new Date().toISOString();
  const date = now.slice(0, 10);
  const note = (req.body?.note || '').trim();

  db.prepare(`
    INSERT INTO attendance_sessions (id, user_id, clock_in, clock_out, note, date)
    VALUES (?, ?, ?, NULL, ?, ?)
  `).run(id, req.user.id, now, note, date);

  db.prepare("UPDATE users SET presence = 'online' WHERE id = ?").run(req.user.id);
  const updatedUser = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));

  io.emit('user:updated', updatedUser);
  io.emit('attendance:updated', { userId: req.user.id });

  res.status(201).json({
    session: { id, userId: req.user.id, user: updatedUser, clockIn: now, clockOut: null, note, date },
  });
});

app.post('/api/attendance/clock-out', authMiddleware, (req, res) => {
  const active = db
    .prepare('SELECT * FROM attendance_sessions WHERE user_id = ? AND clock_out IS NULL')
    .get(req.user.id);

  if (!active) {
    return res.status(400).json({ error: 'No active shift found.' });
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE attendance_sessions SET clock_out = ? WHERE id = ?').run(now, active.id);
  db.prepare("UPDATE users SET presence = 'away' WHERE id = ?").run(req.user.id);
  const updatedUser = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id));

  io.emit('user:updated', updatedUser);
  io.emit('attendance:updated', { userId: req.user.id });

  res.json({ ok: true, clockOut: now });
});

app.get('/api/standups', authMiddleware, (req, res) => {
  const usersMap = getUsersMap();
  const { date } = req.query;
  const rows = date
    ? db.prepare('SELECT * FROM standups WHERE date = ? ORDER BY created_at DESC').all(date)
    : db.prepare('SELECT * FROM standups ORDER BY created_at DESC LIMIT 40').all();

  const standups = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    user: usersMap.get(r.user_id) || null,
    date: r.date,
    mood: r.mood,
    yesterday: r.yesterday,
    today: r.today,
    blockers: r.blockers,
    createdAt: r.created_at,
  }));

  res.json({ standups });
});

app.post('/api/standups', authMiddleware, (req, res) => {
  const { mood = 'focused', yesterday = '', today = '', blockers = '', postToChannel = true } =
    req.body || {};

  if (!yesterday.trim() || !today.trim()) {
    return res
      .status(400)
      .json({ error: 'Please fill in both what you completed and your plan for today.' });
  }

  const id = `st-${uuid().slice(0, 8)}`;
  const now = new Date().toISOString();
  const date = now.slice(0, 10);

  db.prepare(`
    INSERT INTO standups (id, user_id, date, mood, yesterday, today, blockers, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user.id, date, mood, yesterday.trim(), today.trim(), blockers.trim(), now);

  const standup = {
    id,
    userId: req.user.id,
    user: req.user,
    date,
    mood,
    yesterday: yesterday.trim(),
    today: today.trim(),
    blockers: blockers.trim(),
    createdAt: now,
  };

  io.emit('standup:created', standup);

  if (postToChannel) {
    const moodLabels = {
      energized: '⚡ Energized',
      focused: '🎯 Focused',
      steady: '🙂 Steady',
      stretched: '😅 Stretched',
      blocked: '🚧 Blocked',
    };
    postSystemChannelMessage({
      channelId: 'ch-standups',
      userId: req.user.id,
      content: `Posted daily check-in (${moodLabels[mood] || mood})`,
      kind: 'standup',
      metadata: {
        mood,
        yesterday: standup.yesterday,
        today: standup.today,
        blockers: standup.blockers,
      },
    });
  }

  res.status(201).json({ standup });
});

// ==================== TIME TRACKING & WORKLOAD ====================

app.get('/api/time-entries', authMiddleware, (_req, res) => {
  const usersMap = getUsersMap();
  const tasksRows = db.prepare('SELECT id, key, title, status, priority FROM tasks').all();
  const tasksMap = new Map(tasksRows.map((t) => [t.id, t]));

  const rows = db.prepare('SELECT * FROM time_entries ORDER BY started_at DESC LIMIT 120').all();
  const entries = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    user: usersMap.get(r.user_id) || null,
    taskId: r.task_id,
    task: r.task_id ? tasksMap.get(r.task_id) || null : null,
    description: r.description,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    durationSeconds: r.duration_seconds,
    billable: Boolean(r.billable),
    createdAt: r.created_at,
  }));

  res.json({ entries });
});

app.post('/api/time-entries/start', authMiddleware, (req, res) => {
  const { taskId = null, description = '', billable = true } = req.body || {};
  const now = new Date();
  const nowIso = now.toISOString();

  const running = db
    .prepare('SELECT * FROM time_entries WHERE user_id = ? AND ended_at IS NULL')
    .all(req.user.id);
  for (const r of running) {
    const dur = Math.max(1, Math.floor((now.getTime() - new Date(r.started_at).getTime()) / 1000));
    db.prepare('UPDATE time_entries SET ended_at = ?, duration_seconds = ? WHERE id = ?').run(
      nowIso,
      dur,
      r.id
    );
  }

  let finalDesc = description.trim();
  if (!finalDesc && taskId) {
    const task = db.prepare('SELECT key, title FROM tasks WHERE id = ?').get(taskId);
    if (task) finalDesc = `${task.key}: ${task.title}`;
  }
  if (!finalDesc) {
    finalDesc = 'Work session';
  }

  const id = `te-${uuid().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO time_entries (id, user_id, task_id, description, started_at, ended_at, duration_seconds, billable, created_at)
    VALUES (?, ?, ?, ?, ?, NULL, 0, ?, ?)
  `).run(id, req.user.id, taskId || null, finalDesc, nowIso, billable ? 1 : 0, nowIso);

  io.emit('time:updated', { userId: req.user.id });
  res.status(201).json({ id, startedAt: nowIso });
});

app.post('/api/time-entries/:id/stop', authMiddleware, (req, res) => {
  const entry = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Time entry not found' });
  if (entry.user_id !== req.user.id && req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Cannot stop another user’s timer' });
  }
  if (entry.ended_at) {
    return res.json({ ok: true, durationSeconds: entry.duration_seconds });
  }

  const now = new Date();
  const dur = Math.max(1, Math.floor((now.getTime() - new Date(entry.started_at).getTime()) / 1000));
  db.prepare('UPDATE time_entries SET ended_at = ?, duration_seconds = ? WHERE id = ?').run(
    now.toISOString(),
    dur,
    entry.id
  );

  io.emit('time:updated', { userId: entry.user_id });
  res.json({ ok: true, durationSeconds: dur });
});

app.post('/api/time-entries', authMiddleware, (req, res) => {
  const { taskId = null, description = '', durationMinutes = 30, billable = true } = req.body || {};
  const mins = Number(durationMinutes);
  if (!description.trim() || !Number.isFinite(mins) || mins <= 0) {
    return res.status(400).json({ error: 'Description and positive duration are required.' });
  }
  const now = Date.now();
  const durSeconds = Math.round(mins * 60);
  const startedAt = new Date(now - durSeconds * 1000).toISOString();
  const endedAt = new Date(now).toISOString();
  const id = `te-${uuid().slice(0, 8)}`;

  db.prepare(`
    INSERT INTO time_entries (id, user_id, task_id, description, started_at, ended_at, duration_seconds, billable, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    req.user.id,
    taskId || null,
    description.trim(),
    startedAt,
    endedAt,
    durSeconds,
    billable ? 1 : 0,
    endedAt
  );

  io.emit('time:updated', { userId: req.user.id });
  res.status(201).json({ id });
});

app.delete('/api/time-entries/:id', authMiddleware, (req, res) => {
  const entry = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Time entry not found' });
  if (entry.user_id !== req.user.id && req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Cannot delete another user’s entry' });
  }
  db.prepare('DELETE FROM time_entries WHERE id = ?').run(req.params.id);
  io.emit('time:updated', { userId: entry.user_id });
  res.json({ ok: true });
});

// ==================== GLOBAL SEARCH ====================

app.get('/api/search', authMiddleware, (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.json({ channels: [], messages: [], tasks: [], users: [] });
  }
  const like = `%${q}%`;
  const usersMap = getUsersMap();

  const visibleChannels = getChannelsForUser(req.user.id);
  const channels = visibleChannels.filter(
    (c) =>
      c.displayName.toLowerCase().includes(q.toLowerCase()) ||
      c.description.toLowerCase().includes(q.toLowerCase())
  );

  const visibleChannelIds = new Set(visibleChannels.map((c) => c.id));
  const messageRows = db
    .prepare('SELECT * FROM messages WHERE content LIKE ? ORDER BY created_at DESC LIMIT 25')
    .all(like)
    .filter((m) => visibleChannelIds.has(m.channel_id));

  const taskRows = db
    .prepare(
      'SELECT * FROM tasks WHERE title LIKE ? OR description LIKE ? OR key LIKE ? ORDER BY updated_at DESC LIMIT 15'
    )
    .all(like, like, like);

  const userRows = db
    .prepare('SELECT * FROM users WHERE name LIKE ? OR phone LIKE ? OR title LIKE ? LIMIT 15')
    .all(like, like, like);

  res.json({
    channels,
    messages: messageRows.map((m) => enrichMessage(m, usersMap)),
    tasks: taskRows.map((t) => enrichTask(t, usersMap)),
    users: userRows.map(sanitizeUser),
  });
});

// Serve built client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 4000;
server.listen(PORT, () => {
  console.log(`DynoMoves Team Tracker listening on port ${PORT}`);
});
