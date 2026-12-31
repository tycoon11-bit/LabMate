// FR-01: truy vấn users (SQL tham số)
export const makeUserRepo = (db) => ({
  hasManager: () => Boolean(db.prepare("SELECT 1 FROM users WHERE role='MANAGER' LIMIT 1").get()),
  insertManager: ({ username, email, fullName }, hash) =>
    db.prepare(`INSERT INTO users (username, email, full_name, password_hash, role, must_change_password)
                VALUES (?, ?, ?, ?, 'MANAGER', 1)`).run(username, email, fullName, hash),
  findByUsername: (username) => db.prepare('SELECT * FROM users WHERE username = ?').get(username),
  // FR-11: đăng nhập bằng username hoặc email (không phân biệt hoa thường)
  findByLogin: (login) =>
    db.prepare('SELECT * FROM users WHERE username = ? OR lower(email) = lower(?)').get(login, login),
  findById: (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id),
  updatePassword: (id, passwordHash) =>
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(passwordHash, id),
});
