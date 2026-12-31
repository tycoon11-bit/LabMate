// Dữ liệu mẫu (docs/03 Bước 5). Idempotent: xóa hết rồi nạp lại trong 1 transaction.
// Ngày tính tương đối theo `now`; ngày mai P1 08:00-11:00 để trống cho kịch bản demo.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openConfiguredDb } from './environment.js';
import { hashPassword } from '../utils/password.js';
import { addDays, toDateStr, toMin } from '../utils/time.js';

// A-25: [username, họ tên, vai trò, email, mật khẩu ban đầu]. SV, GV phải đổi mật khẩu lần đầu (A-26).
export const ACCOUNTS = [
  ['sv.an', 'Nguyễn Văn An', 'STUDENT', 'an.nv@gmail.com', 'sinhvien@fpt'],
  ['sv.binh', 'Trần Thị Bình', 'STUDENT', 'binh.tt@gmail.com', 'sinhvien@fpt'],
  ['gv.minh', 'TS. Lê Văn Minh', 'LECTURER', 'minh.lv@gmail.com', 'minhlv@gv.fpt.edu'],
  ['ql.lan', 'Phạm Thị Lan', 'MANAGER', 'lan.pt@gmail.com', '123456'],
  ['sv.dung', 'Lê Hoàng Dũng', 'STUDENT', 'dung@gmail.com', 'sinhvien@fpt'],
  ['gv.hoa', 'ThS. Nguyễn Thị Hoa', 'LECTURER', 'hoa.nt@gmail.com', 'hoant@gv.fpt.edu'],
  ['gv.an', 'ThS. Bùi Đức An', 'LECTURER', 'anbd2@gmail.com', 'adbd2@gv.fpt.edu'],
];
export const passwordOf = (username) => ACCOUNTS.find((a) => a[0] === username)[4];

const ROOMS = [
  ['P1', 'Lab Mạng máy tính', 40, ['projector', 'pc']],
  ['P2', 'Lab Lập trình', 50, ['projector', 'pc']],
  ['P3', 'Lab AI', 30, ['pc', 'gpu', 'projector']],
  ['P4', 'Lab IoT', 25, ['iot_kit', 'tv']],
  ['P5', 'Phòng thảo luận', 12, ['tv', 'whiteboard']],
];

// [phòng, người đặt, ngày lệch, bắt đầu, kết thúc, sĩ số, mục đích, trạng thái, lý do, giờ tạo lùi lại]
const UPCOMING = [
  ['P1', 'gv.hoa', 1, '16:00', '18:00', 38, 'Thực hành Mạng máy tính – lớp 22CT1', 'APPROVED'],
  ['P2', 'gv.hoa', 1, '13:00', '16:00', 48, 'Thực hành Lập trình Web – lớp 22CT2', 'APPROVED'],
  ['P4', 'sv.dung', 1, '08:00', '10:00', 6, 'Nhóm đồ án IoT: lắp cảm biến nhiệt độ', 'APPROVED'],
  // Cặp PENDING trùng giờ để demo BR-08/BR-09: SV gửi trước, GV gửi sau
  ['P3', 'sv.dung', 1, '13:30', '15:00', 15, 'CLB AI: luyện đề Kaggle', 'PENDING', null, 3],
  ['P3', 'gv.minh', 1, '13:00', '15:00', 28, 'Thực hành Học máy – lớp 23KHDL', 'PENDING', null, 1],
  ['P5', 'sv.an', 1, '15:00', '17:00', 6, 'Họp nhóm đồ án Công nghệ phần mềm', 'PENDING'],
  ['P1', 'gv.hoa', 2, '07:30', '09:30', 40, 'Thực hành Mạng máy tính – lớp 22CT3', 'APPROVED'],
  ['P2', 'sv.binh', 2, '09:00', '11:00', 20, 'Ôn tập Cấu trúc dữ liệu cho nhóm học tập', 'PENDING'],
  ['P5', 'sv.an', 2, '09:00', '10:00', 10, 'Họp CLB Tin học', 'REJECTED', 'Phòng P5 đang bảo trì tivi, vui lòng chọn P4.'],
  ['P3', 'gv.minh', 3, '08:00', '11:00', 30, 'Seminar: Fine-tune mô hình ngôn ngữ lớn', 'APPROVED'],
  ['P1', 'sv.binh', 3, '13:00', '15:00', 12, 'Luyện thi CCNA', 'CANCELLED'],
  ['P2', 'gv.hoa', 3, '07:00', '10:00', 50, 'Thi thực hành giữa kỳ Lập trình C – lớp 24CT1', 'APPROVED'],
  ['P4', 'gv.hoa', 4, '13:00', '16:00', 24, 'Thực hành Hệ thống nhúng – lớp 22KTMT', 'APPROVED'],
  ['P2', 'gv.minh', 5, '13:00', '16:00', 45, 'Hackathon nội bộ khoa CNTT', 'APPROVED'],
  ['P5', 'sv.an', 6, '08:00', '09:30', 4, 'Phỏng vấn thử thực tập', 'PENDING'],
];

// Lịch sử 30 ngày đã qua (FR-08): mẫu cố định theo phòng, bỏ Chủ nhật
function history(now) {
  const rows = [];
  for (let d = -30; d <= -1; d++) {
    const day = addDays(now, d);
    if (day.getDay() === 0) continue;
    rows.push(['P2', 'gv.minh', d, '07:30', '10:30', 45, 'Thực hành Lập trình hướng đối tượng', 'APPROVED']);
    if (d % 2 === 0) rows.push(['P1', 'gv.hoa', d, '13:00', '16:00', 36, 'Thực hành Mạng máy tính', 'APPROVED']);
    if (d % 3 === 0) rows.push(['P3', 'gv.minh', d, '13:00', '16:00', 28, 'Thực hành Học máy', 'APPROVED']);
    if (d % 5 === 0) rows.push(['P4', 'sv.dung', d, '14:00', '16:00', 8, 'Nhóm đồ án IoT', 'APPROVED']);
    if (d % 4 === 0) rows.push(['P5', 'sv.an', d, '15:00', '16:30', 6, 'Họp nhóm đồ án', 'APPROVED']);
  }
  return rows;
}

// forcePasswordChange=false dùng trong test để không phải đổi mật khẩu trước mỗi lời gọi
export function seed(db, now = new Date(), options = {}) {
  if (!db.memory) throw new Error('Fixture test chỉ dành cho SQLite trong bộ nhớ.');
  return populate(db, now, options);
}

function populate(db, now, { forcePasswordChange = true, ifNew = false } = {}) {
  const run = db.transaction(() => {
    if (ifNew && db.prepare('SELECT 1 FROM users UNION ALL SELECT 1 FROM rooms LIMIT 1').get()) return null;
    for (const t of ['sessions', 'bookings', 'rooms', 'users']) db.prepare(`DELETE FROM ${t}`).run();
    db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('users','rooms','bookings')").run();

    const userIds = {};
    const insUser = db.prepare(
      'INSERT INTO users (username, password_hash, full_name, role, email, must_change_password) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const [username, fullName, role, email, password] of ACCOUNTS) {
      const mustChange = forcePasswordChange && role !== 'MANAGER' ? 1 : 0; // A-26
      userIds[username] = insUser.run(username, hashPassword(password), fullName, role, email, mustChange).lastInsertRowid;
    }

    const roomIds = {};
    const insRoom = db.prepare('INSERT INTO rooms (code, name, capacity, equipment) VALUES (?, ?, ?, ?)');
    for (const [code, name, capacity, equipment] of ROOMS) {
      roomIds[code] = insRoom.run(code, name, capacity, JSON.stringify(equipment)).lastInsertRowid;
    }

    const insBooking = db.prepare(
      `INSERT INTO bookings (room_id, user_id, date, start_min, end_min, attendees, purpose, status, reason, created_at, decided_by, decided_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const manager = userIds['ql.lan'];
    const rows = [...history(now), ...UPCOMING];
    for (const [room, user, offset, start, end, attendees, purpose, status, reason = null, hoursAgo = 24] of rows) {
      const date = toDateStr(addDays(now, offset));
      const created = new Date(Math.min(now.getTime(), addDays(now, offset - 2).getTime()) - hoursAgo * 3600e3);
      const decided = status === 'APPROVED' || status === 'REJECTED';
      insBooking.run(
        roomIds[room], userIds[user], date, toMin(start), toMin(end), attendees, purpose, status, reason,
        created.toISOString(), decided ? manager : null, decided ? new Date(created.getTime() + 1800e3).toISOString() : null,
      );
    }
    return { users: ACCOUNTS.length, rooms: ROOMS.length, bookings: rows.length };
  });
  return run.immediate();
}

// Không đoán môi trường từ NODE_ENV hay đường dẫn dự phòng.
if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  let db;
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--if-new')) throw new Error('Tùy chọn seed không hợp lệ.');
    db = openConfiguredDb(['demo']);
    const counts = populate(db, new Date(), { ifNew: args.length === 1 });
    console.log(counts ? `Demo: ${counts.users} người dùng, ${counts.rooms} phòng, ${counts.bookings} đơn.` : 'Giữ dữ liệu demo hiện có.');
  } catch (err) {
    console.error('Không thể seed demo.', err.message);
    process.exitCode = 1;
  } finally {
    db?.close();
  }
}
