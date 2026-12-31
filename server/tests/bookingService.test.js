// Unit test BR-01..09, BR-11, BR-12 (spec mục E-1). now cố định = 2026-11-03 07:30 (Thứ 3).
import { describe, it, expect, beforeEach } from 'vitest';
import { makeServices } from '../src/app.js';
import { makeTestDb } from './helpers.js';

const NOW = new Date(2026, 10, 3, 7, 30);
const D = '2026-11-04'; // ngày mai: seed để trống P1 08:00-11:00

let db, svc, users, P1;
const user = (username) => users[username];
const create = (who, over = {}, now = NOW) =>
  svc.bookingService.create(
    user(who),
    { roomId: P1, date: D, start: '08:00', end: '10:00', attendees: 30, purpose: 'Ôn thi CCNA', ...over },
    now,
  );
const codeOf = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.code;
  }
  return 'NO_ERROR';
};

beforeEach(() => {
  db = makeTestDb(NOW);
  svc = makeServices(db);
  users = Object.fromEntries(db.prepare('SELECT id, username, role FROM users').all().map((u) => [u.username, u]));
  P1 = db.prepare("SELECT id FROM rooms WHERE code = 'P1'").get().id;
});

describe('FR-03 gửi yêu cầu', () => {
  it('hợp lệ → PENDING', () => {
    const r = create('sv.an');
    expect(r.booking).toMatchObject({ status: 'PENDING', start: '08:00', end: '10:00', room: { code: 'P1' } });
    expect(r.pendingOverlapCount).toBe(0);
  });
  it('phòng không tồn tại → ROOM_NOT_FOUND', () => expect(codeOf(() => create('sv.an', { roomId: 999 }))).toBe('ROOM_NOT_FOUND'));
  it('BR-01 start ≥ end', () => expect(codeOf(() => create('sv.an', { start: '10:00', end: '08:00' }))).toBe('INVALID_TIME_RANGE'));
  it('BR-01 ngoài giờ mở cửa', () => {
    expect(codeOf(() => create('sv.an', { start: '06:30', end: '08:00' }))).toBe('OUTSIDE_OPENING_HOURS');
    expect(codeOf(() => create('sv.an', { start: '20:00', end: '21:30' }))).toBe('OUTSIDE_OPENING_HOURS');
  });
  it('BR-01 kết thúc đúng 21:00 được phép (A-03)', () => expect(create('sv.an', { start: '20:00', end: '21:00' }).booking.status).toBe('PENDING'));
  it('BR-01 bước 30 phút', () => expect(codeOf(() => create('sv.an', { start: '08:15' }))).toBe('INVALID_TIME_STEP'));
  it('BR-01 thời lượng > 4 giờ', () => expect(codeOf(() => create('sv.an', { end: '12:30' }))).toBe('INVALID_DURATION'));
  it('BR-02 quá khứ', () =>
    expect(codeOf(() => create('sv.an', { date: '2026-11-03', start: '07:00', end: '08:00' }))).toBe('BOOKING_IN_PAST'));
  it('BR-02 quá 30 ngày', () => expect(codeOf(() => create('sv.an', { date: '2026-12-04' }))).toBe('TOO_FAR_AHEAD'));
  it('BR-03 vượt sức chứa', () => expect(codeOf(() => create('sv.an', { attendees: 41 }))).toBe('EXCEEDS_CAPACITY'));

  it('BR-04 trùng đã duyệt → BOOKING_CONFLICT, không thêm bản ghi', () => {
    const a = create('sv.an');
    svc.bookingService.approve(user('ql.lan'), a.booking.id, NOW);
    const before = db.prepare('SELECT COUNT(*) c FROM bookings').get().c;
    let err;
    try {
      create('sv.binh', { start: '09:00', end: '11:00' });
    } catch (e) {
      err = e;
    }
    expect(err.code).toBe('BOOKING_CONFLICT');
    expect(err.status).toBe(409);
    expect(err.message).toBe('Phòng P1 đã được duyệt 08:00-10:00 ngày 04/11. Vui lòng chọn giờ khác.');
    expect(db.prepare('SELECT COUNT(*) c FROM bookings').get().c).toBe(before);
  });
  it('BR-04 chạm biên không tính là trùng', () => {
    svc.bookingService.approve(user('ql.lan'), create('sv.an').booking.id, NOW);
    expect(create('sv.binh', { start: '10:00', end: '11:00' }).booking.status).toBe('PENDING');
  });
  it('BR-01 tối đa 3 giờ (A-20)', () => {
    expect(codeOf(() => create('sv.an', { end: '11:30' }))).toBe('INVALID_DURATION');
    expect(create('sv.an', { end: '11:00' }).booking.status).toBe('PENDING');
  });
  it('BR-13 không giữ 2 phòng cùng khung giờ (khác phòng)', () => {
    create('sv.an');
    const P2 = db.prepare("SELECT id FROM rooms WHERE code = 'P2'").get().id;
    let err;
    try {
      create('sv.an', { roomId: P2, start: '09:00', end: '11:00' });
    } catch (e) {
      err = e;
    }
    expect(err.code).toBe('OVERLAPS_OWN_BOOKING');
    expect(err.message).toBe('Bạn đã có yêu cầu P1 08:00-10:00 ngày 04/11. Mỗi người chỉ được đặt 1 phòng trong cùng một khung giờ.');
    expect(create('sv.an', { roomId: P2, start: '10:00', end: '11:00' }).booking.status).toBe('PENDING'); // chạm biên được
  });
  it('BR-14 tối đa 5 yêu cầu/ngày; hủy thì được đặt thêm', () => {
    const day = '2026-11-07';
    const slots = [['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '11:00'], ['11:00', '12:00'], ['13:00', '14:00']];
    const ids = slots.map(([start, end]) => create('gv.minh', { date: day, start, end }).booking.id);
    let err;
    try {
      create('gv.minh', { date: day, start: '14:00', end: '15:00' });
    } catch (e) {
      err = e;
    }
    expect(err.code).toBe('DAILY_LIMIT_EXCEEDED');
    expect(err.message).toBe('Bạn đã đặt đủ 5 yêu cầu cho ngày 07/11 (tối đa 5 yêu cầu/ngày).');
    svc.bookingService.cancel(user('gv.minh'), ids[0], NOW);
    expect(create('gv.minh', { date: day, start: '14:00', end: '15:00' }).booking.status).toBe('PENDING');
  });
  it('BR-05 trùng PENDING vẫn cho gửi, đếm số trùng', () => {
    create('sv.an');
    expect(create('sv.binh', { start: '09:00', end: '11:00' }).pendingOverlapCount).toBe(1);
  });
});

describe('FR-04 duyệt / từ chối', () => {
  it('BR-06 duyệt 2 lần → INVALID_STATUS', () => {
    const id = create('sv.an').booking.id;
    expect(svc.bookingService.approve(user('ql.lan'), id, NOW).booking.status).toBe('APPROVED');
    expect(codeOf(() => svc.bookingService.approve(user('ql.lan'), id, NOW))).toBe('INVALID_STATUS');
  });
  it('BR-06 duyệt khi đã có lịch duyệt trùng → BOOKING_CONFLICT', () => {
    const a = create('sv.an').booking.id;
    const b = create('sv.binh', { start: '09:00', end: '11:00' }).booking.id;
    db.prepare("UPDATE bookings SET status = 'APPROVED' WHERE id = ?").run(a);
    expect(codeOf(() => svc.bookingService.approve(user('ql.lan'), b, NOW))).toBe('BOOKING_CONFLICT');
  });
  it('A-13 không duyệt yêu cầu đã quá giờ → BOOKING_EXPIRED', () => {
    const id = create('sv.an').booking.id;
    expect(codeOf(() => svc.bookingService.approve(user('ql.lan'), id, new Date(2026, 10, 4, 8, 0)))).toBe('BOOKING_EXPIRED');
  });
  it('không có booking → BOOKING_NOT_FOUND', () =>
    expect(codeOf(() => svc.bookingService.approve(user('ql.lan'), 99999, NOW))).toBe('BOOKING_NOT_FOUND'));
  it('BR-07 lý do < 5 ký tự → REASON_REQUIRED, giữ PENDING', () => {
    const id = create('sv.an').booking.id;
    expect(codeOf(() => svc.bookingService.reject(user('ql.lan'), id, 'abc', NOW))).toBe('REASON_REQUIRED');
    expect(db.prepare('SELECT status FROM bookings WHERE id = ?').get(id).status).toBe('PENDING');
  });
  it('từ chối có lý do → REJECTED, người đặt thấy lý do', () => {
    const id = create('sv.an').booking.id;
    svc.bookingService.reject(user('ql.lan'), id, '  Phòng đang bảo trì  ', NOW);
    const mine = svc.bookingService.listMine(user('sv.an')).find((b) => b.id === id);
    expect(mine).toMatchObject({ status: 'REJECTED', reason: 'Phòng đang bảo trì' });
    expect(mine.decidedAt).toBeTruthy();
  });
  it('BR-08 danh sách chờ: mới gửi lên đầu, có đếm trùng giờ', () => {
    create('sv.an');
    const later = create('sv.binh', { start: '09:00', end: '11:00' }, new Date(NOW.getTime() + 60e3)).booking.id;
    const list = svc.bookingService.listPending(NOW);
    expect(list[0].id).toBe(later);
    expect(list[0].overlapCount).toBe(1);
    const p3 = list.find((b) => b.room.code === 'P3' && b.user.role === 'LECTURER');
    expect(p3.overlapCount).toBe(1);
  });
  it('A-23 người đặt thấy họ tên QL đã quyết định', () => {
    const id = create('sv.an').booking.id;
    svc.bookingService.approve(user('ql.lan'), id, NOW);
    const mine = svc.bookingService.listMine(user('sv.an')).find((b) => b.id === id);
    expect(mine.decider).toEqual({ fullName: 'Phạm Thị Lan' });
    expect(svc.bookingService.listPending(NOW)[0].decider).toBeNull();
  });
  it('BR-09 duyệt GV → SV trùng giờ bị từ chối "Ưu tiên lịch giảng dạy"', () => {
    const gv = svc.bookingService.listPending(NOW).find((b) => b.room.code === 'P3' && b.user.role === 'LECTURER');
    const r = svc.bookingService.approve(user('ql.lan'), gv.id, NOW);
    expect(r.autoRejected).toEqual([{ id: expect.any(Number), reason: 'Ưu tiên lịch giảng dạy' }]);
    const sv = db.prepare('SELECT status, reason FROM bookings WHERE id = ?').get(r.autoRejected[0].id);
    expect(sv).toEqual({ status: 'REJECTED', reason: 'Ưu tiên lịch giảng dạy' });
  });
  it('BR-09 duyệt SV → SV khác trùng giờ bị từ chối "Trùng lịch đã duyệt"', () => {
    const a = create('sv.an').booking.id;
    const b = create('sv.binh', { start: '09:00', end: '11:00' }).booking.id;
    const r = svc.bookingService.approve(user('ql.lan'), a, NOW);
    expect(r.autoRejected).toEqual([{ id: b, reason: 'Trùng lịch đã duyệt' }]);
  });
});

describe('FR-05 hủy', () => {
  it('chủ yêu cầu hủy APPROVED trước giờ → CANCELLED, khung giờ được giải phóng', () => {
    const id = create('sv.an').booking.id;
    svc.bookingService.approve(user('ql.lan'), id, NOW);
    expect(svc.bookingService.cancel(user('sv.an'), id, NOW).booking.status).toBe('CANCELLED');
    expect(create('sv.binh').booking.status).toBe('PENDING');
  });
  it('BR-11 hủy yêu cầu của người khác → FORBIDDEN', () => {
    const id = create('sv.an').booking.id;
    expect(codeOf(() => svc.bookingService.cancel(user('sv.binh'), id, NOW))).toBe('FORBIDDEN');
  });
  it('BR-12 hủy REJECTED hoặc sau giờ bắt đầu → CANNOT_CANCEL', () => {
    const a = create('sv.an').booking.id;
    svc.bookingService.reject(user('ql.lan'), a, 'Không phù hợp', NOW);
    expect(codeOf(() => svc.bookingService.cancel(user('sv.an'), a, NOW))).toBe('CANNOT_CANCEL');
    const b = create('sv.an', { start: '13:00', end: '14:00' }).booking.id;
    expect(codeOf(() => svc.bookingService.cancel(user('sv.an'), b, new Date(2026, 10, 4, 13, 0)))).toBe('CANNOT_CANCEL');
  });
});
