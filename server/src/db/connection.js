import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

// Mở DB và đảm bảo schema. dbPath = ':memory:' cho test.
export function openDb(dbPath, applicationId) {
  if (dbPath !== ':memory:') {
    if (!Number.isInteger(applicationId)) throw new Error('Thiếu mã môi trường SQLite.');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  try {
    if (dbPath !== ':memory:') {
      db.transaction(() => {
        const current = db.pragma('application_id', { simple: true });
        if (current === applicationId) return;
        if (current !== 0 || db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()) {
          throw new Error('DB khác môi trường hoặc chưa có nhãn. Không tự chuyển đổi DB cũ.');
        }
        db.pragma(`application_id = ${applicationId}`);
      }).immediate();
    }
    initializeSchema(db, dbPath);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function initializeSchema(db, dbPath) {
  db.pragma('foreign_keys = ON');
  if (dbPath !== ':memory:') db.pragma('journal_mode = WAL');
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
  // Migration cho DB tạo trước FR-11: thêm cột còn thiếu
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('email')) db.exec('ALTER TABLE users ADD COLUMN email TEXT');
  if (!cols.includes('must_change_password')) {
    db.exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)');
  if (!db.pragma('table_info(sessions)').some((c) => c.name === 'last_seen_ms')) {
    db.transaction(() => {
      db.exec('ALTER TABLE sessions ADD COLUMN last_seen_ms INTEGER NOT NULL DEFAULT 0');
      db.exec('DELETE FROM sessions'); // phiên cũ lưu token thô, yêu cầu đăng nhập lại
    }).immediate();
  }
}
