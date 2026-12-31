// DB ':memory:' đã seed, dùng chung cho unit và integration test.
// Mặc định bỏ bắt đổi mật khẩu lần đầu (A-26); test FR-11 truyền forcePasswordChange: true.
import { openDb } from '../src/db/connection.js';
import { seed } from '../src/db/seed.js';
export { passwordOf as pw } from '../src/db/seed.js';

export function makeTestDb(now = new Date(), opts = { forcePasswordChange: false }) {
  const db = openDb(':memory:');
  seed(db, now, opts);
  return db;
}
