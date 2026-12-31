// A-06: chỉ giữ mã băm của Bearer token trong SQLite.
import { createHash } from 'node:crypto';
import { config } from '../config.js';

const key = (token) => createHash('sha256').update(token).digest('hex');
const cutoff = (now) => [new Date(now.getTime() - config.session.absoluteMs).toISOString(), now.getTime() - config.session.idleMs];

export const makeSessionRepo = (db) => ({
  create(token, userId, now) {
    db.prepare('DELETE FROM sessions WHERE created_at <= ? OR last_seen_ms <= ?').run(...cutoff(now));
    db.prepare('INSERT INTO sessions (token,user_id,created_at,last_seen_ms) VALUES (?,?,?,?)')
      .run(key(token), userId, now.toISOString(), now.getTime());
  },
  findUserByToken(token, now, active) {
    const digest = key(token);
    const user = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id
      WHERE s.token=? AND s.created_at > ? AND s.last_seen_ms > ?`).get(digest, ...cutoff(now));
    if (user && active) db.prepare('UPDATE sessions SET last_seen_ms=? WHERE token=?').run(now.getTime(), digest);
    return user;
  },
  delete: (token) => db.prepare('DELETE FROM sessions WHERE token=?').run(key(token)),
  revokeAll: (userId) => db.prepare('DELETE FROM sessions WHERE user_id=?').run(userId),
});
