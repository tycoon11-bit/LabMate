// FR-02..05, FR-08: truy vấn bookings. Chỉ SQL, không quy tắc nghiệp vụ.
const SELECT_FULL = `
  SELECT b.*, r.code AS room_code, r.name AS room_name,
         u.full_name AS user_full_name, u.role AS user_role,
         d.full_name AS decider_full_name
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN users u ON u.id = b.user_id
  LEFT JOIN users d ON d.id = b.decided_by`;

export const makeBookingRepo = (db) => ({
  findById: (id) => db.prepare(`${SELECT_FULL} WHERE b.id = ?`).get(id),

  findByDateAndStatuses: (date, statuses) =>
    db
      .prepare(`${SELECT_FULL} WHERE b.date = ? AND b.status IN (${statuses.map(() => '?').join(',')}) ORDER BY b.start_min`)
      .all(date, ...statuses),

  // Các booking cùng phòng/ngày giao khoảng [startMin, endMin) với trạng thái cho trước (BR-04, BR-05, BR-09)
  findOverlapping: (roomId, date, startMin, endMin, status, excludeId = 0) =>
    db
      .prepare(
        `${SELECT_FULL} WHERE b.room_id = ? AND b.date = ? AND b.status = ?
         AND b.start_min < ? AND b.end_min > ? AND b.id <> ? ORDER BY b.start_min`,
      )
      .all(roomId, date, status, endMin, startMin, excludeId),

  // BR-13: yêu cầu còn hiệu lực của cùng người, phòng bất kỳ, giao khung giờ
  findUserOverlapping: (userId, date, startMin, endMin) =>
    db
      .prepare(
        `${SELECT_FULL} WHERE b.user_id = ? AND b.date = ? AND b.status IN ('PENDING','APPROVED')
         AND b.start_min < ? AND b.end_min > ? ORDER BY b.start_min`,
      )
      .all(userId, date, endMin, startMin),

  // BR-14: số yêu cầu còn hiệu lực của 1 người trong 1 ngày
  countUserActiveOnDate: (userId, date) =>
    db
      .prepare("SELECT COUNT(*) AS c FROM bookings WHERE user_id = ? AND date = ? AND status IN ('PENDING','APPROVED')")
      .get(userId, date).c,

  findByUser: (userId) => db.prepare(`${SELECT_FULL} WHERE b.user_id = ? ORDER BY b.created_at DESC, b.id DESC`).all(userId),

  // FR-10: yêu cầu đã xử lý, mới nhất trước
  findHistory: (statuses, limit = 300) =>
    db
      .prepare(
        `${SELECT_FULL} WHERE b.status IN (${statuses.map(() => '?').join(',')})
         ORDER BY COALESCE(b.decided_at, b.created_at) DESC, b.id DESC LIMIT ?`,
      )
      .all(...statuses, limit),

  findPendingFrom: (fromDate) =>
    db.prepare(`${SELECT_FULL} WHERE b.status = 'PENDING' AND b.date >= ?`).all(fromDate),

  insert: (b) =>
    db
      .prepare(
        `INSERT INTO bookings (room_id, user_id, date, start_min, end_min, attendees, purpose, status, created_at)
         VALUES (@roomId, @userId, @date, @startMin, @endMin, @attendees, @purpose, @status, @createdAt)`,
      )
      .run(b).lastInsertRowid,

  updateStatus: (id, { status, reason = null, decidedBy = null, decidedAt = null }) =>
    db
      .prepare('UPDATE bookings SET status = ?, reason = ?, decided_by = ?, decided_at = ? WHERE id = ?')
      .run(status, reason, decidedBy, decidedAt, id),

  // FR-05: đổi trạng thái, giữ nguyên thông tin duyệt cũ
  setStatus: (id, status) => db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, id),

  sumApprovedMinutesByRoom: (fromDate, toDate) =>
    db
      .prepare(
        `SELECT room_id, SUM(end_min - start_min) AS minutes FROM bookings
         WHERE status = 'APPROVED' AND date BETWEEN ? AND ? GROUP BY room_id`,
      )
      .all(fromDate, toDate),
});
