import jwt from 'jsonwebtoken';
import { db, sanitizeUser } from './db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'dynomoves-team-tracker-dev-secret-2026';

export function signToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '14d' });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const payload = verifyToken(token);
  if (!payload?.sub) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!userRow) {
    return res.status(401).json({ error: 'User not found' });
  }
  req.user = sanitizeUser(userRow);
  next();
}
