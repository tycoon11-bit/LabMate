// FR-03, FR-04, FR-05: toàn bộ quy tắc BR-01..09, BR-11, BR-12
import { config, ROLES, STATUS } from '../config.js';
import { AppError } from '../middleware/errors.js';
import { addDays, fromMin, toDateStr, toMin } from '../utils/time.js';
import { ddmm, toBookingDto } from './mappers.js';

const B = config.booking;

const startDateTime = (date, startMin) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, Math.floor(startMin / 60), startMin % 60);
};
const hasStarted = (b, now) => startDateTime(b.date, b.start_min) <= now;

const conflictError = (c, suffix = '') =>
  new AppError(
    'BOOKING_CONFLICT',
    409,
    `Phòng ${c.room_code} đã được duyệt ${fromMin(c.start_min)}-${fromMin(c.end_min)} ngày ${ddmm(c.date)}.${suffix}`,
  );
const invalidStatus = () => new AppError('INVALID_STATUS', 409, 'Yêu cầu này đã được xử lý, vui lòng tải lại.');

// BR-01, BR-02: dùng chung cho FR-03 và FR-06
export function checkSlot({ date, start, end }, now) {
  const s = toMin(start);
  const e = toMin(end);
  if (s >= e) throw new AppError('INVALID_TIME_RANGE', 400, 'Giờ kết thúc phải sau giờ bắt đầu.');
  if (s < B.openMin || e > B.closeMin) {
    throw new AppError('OUTSIDE_OPENING_HOURS', 400, `Lab chỉ mở từ ${fromMin(B.openMin)} đến ${fromMin(B.closeMin)}.`);
  }
  if (s % B.stepMin || e % B.stepMin) {
    throw new AppError('INVALID_TIME_STEP', 400, `Giờ phải theo bước ${B.stepMin} phút (VD 08:00, 08:30).`);
  }
  const dur = e - s;
  if (dur < B.minDurationMin || dur > B.maxDurationMin) {
    throw new AppError('INVALID_DURATION', 400, `Thời lượng đặt từ ${B.minDurationMin} phút đến ${B.maxDurationMin / 60} giờ.`);
  }
  if (startDateTime(date, s) <= now) throw new AppError('BOOKING_IN_PAST', 400, 'Không thể đặt phòng cho thời điểm đã qua.');
  if (date > toDateStr(addDays(now, B.maxDaysAhead))) {
    throw new AppError('TOO_FAR_AHEAD', 400, `Chỉ được đặt trước tối đa ${B.maxDaysAhead} ngày.`);
  }
  return { startMin: s, endMin: e };
}

const overlaps = (a, b) =>
  a.id !== b.id && a.room_id === b.room_id && a.date === b.date && a.start_min < b.end_min && a.end_min > b.start_min;

export const makeBookingService = ({ db, roomRepo, bookingRepo }) => {
  const findApprovedConflict = (roomId, date, s, e, excludeId = 0) =>
    bookingRepo.findOverlapping(roomId, date, s, e, STATUS.APPROVED, excludeId)[0];

  const getOr404 = (id) => {
    const b = bookingRepo.findById(id);
    if (!b) throw new AppError('BOOKING_NOT_FOUND', 404, 'Không tìm thấy yêu cầu đặt phòng.');
    return b;
  };

  return {
    // FR-03 (vai trò BR-11 đã kiểm ở route)
    create: (user, input, now = new Date()) => {
      const room = roomRepo.findById(input.roomId);
      if (!room) throw new AppError('ROOM_NOT_FOUND', 404, 'Không tìm thấy phòng.');
      const { startMin, endMin } = checkSlot(input, now); // BR-01, BR-02
      if (input.attendees > room.capacity) {
        throw new AppError('EXCEEDS_CAPACITY', 400, `Phòng ${room.code} chỉ chứa tối đa ${room.capacity} người.`); // BR-03
      }
      // BR-04 + ghi trong 1 transaction (NFR-01)
      const id = db
        .transaction(() => {
          const c = findApprovedConflict(room.id, input.date, startMin, endMin);
          if (c) throw conflictError(c, ' Vui lòng chọn giờ khác.');
          // BR-13: không giữ 2 phòng trong cùng khung giờ
          const own = bookingRepo.findUserOverlapping(user.id, input.date, startMin, endMin)[0];
          if (own) {
            throw new AppError(
              'OVERLAPS_OWN_BOOKING',
              409,
              `Bạn đã có yêu cầu ${own.room_code} ${fromMin(own.start_min)}-${fromMin(own.end_min)} ngày ${ddmm(own.date)}. Mỗi người chỉ được đặt 1 phòng trong cùng một khung giờ.`,
            );
          }
          // BR-14: tối đa N yêu cầu còn hiệu lực mỗi ngày
          if (bookingRepo.countUserActiveOnDate(user.id, input.date) >= B.dailyLimit) {
            throw new AppError(
              'DAILY_LIMIT_EXCEEDED',
              409,
              `Bạn đã đặt đủ ${B.dailyLimit} yêu cầu cho ngày ${ddmm(input.date)} (tối đa ${B.dailyLimit} yêu cầu/ngày).`,
            );
          }
          return bookingRepo.insert({
            roomId: room.id,
            userId: user.id,
            date: input.date,
            startMin,
            endMin,
            attendees: input.attendees,
            purpose: input.purpose,
            status: STATUS.PENDING,
            createdAt: now.toISOString(),
          });
        })
        .immediate();
      // BR-05: trùng PENDING vẫn cho gửi, báo số lượng
      const pendingOverlapCount = bookingRepo.findOverlapping(room.id, input.date, startMin, endMin, STATUS.PENDING, id).length;
      return { booking: toBookingDto(bookingRepo.findById(id)), pendingOverlapCount };
    },

    // FR-04: người đặt xem trạng thái
    listMine: (user) => bookingRepo.findByUser(user.id).map(toBookingDto),

    // FR-10 (A-24): lịch sử đã xử lý cho QL
    listHistory: (status) =>
      bookingRepo.findHistory(status ? [status] : [STATUS.APPROVED, STATUS.REJECTED, STATUS.CANCELLED]).map(toBookingDto),

    // FR-04, BR-08 (A-22): mới gửi lên đầu
    listPending: (now = new Date()) => {
      const rows = bookingRepo.findPendingFrom(toDateStr(now));
      return rows
        .map((b) => ({ ...toBookingDto(b), overlapCount: rows.filter((o) => overlaps(b, o)).length }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
    },

    // FR-04, BR-06, BR-09, A-13, A-14
    approve: (manager, id, now = new Date()) =>
      db
        .transaction(() => {
          const b = getOr404(id);
          if (b.status !== STATUS.PENDING) throw invalidStatus();
          if (hasStarted(b, now)) throw new AppError('BOOKING_EXPIRED', 409, 'Yêu cầu đã quá giờ bắt đầu, không thể duyệt.');
          const c = findApprovedConflict(b.room_id, b.date, b.start_min, b.end_min, b.id);
          if (c) throw conflictError(c);
          const decidedAt = now.toISOString();
          bookingRepo.updateStatus(b.id, { status: STATUS.APPROVED, decidedBy: manager.id, decidedAt });
          const autoRejected = bookingRepo
            .findOverlapping(b.room_id, b.date, b.start_min, b.end_min, STATUS.PENDING, b.id)
            .map((o) => {
              const reason =
                b.user_role === ROLES.LECTURER && o.user_role === ROLES.STUDENT ? 'Ưu tiên lịch giảng dạy' : 'Trùng lịch đã duyệt';
              bookingRepo.updateStatus(o.id, { status: STATUS.REJECTED, reason, decidedBy: manager.id, decidedAt });
              return { id: o.id, reason };
            });
          return { booking: toBookingDto(bookingRepo.findById(b.id)), autoRejected };
        })
        .immediate(),

    // FR-04, BR-07: kiểm trạng thái trước, rồi mới kiểm lý do (spec mục E bước 10)
    reject: (manager, id, reason, now = new Date()) => {
      const b = getOr404(id);
      if (b.status !== STATUS.PENDING) throw invalidStatus();
      const r = typeof reason === 'string' ? reason.trim() : '';
      if (r.length < 5 || r.length > 200) {
        throw new AppError('REASON_REQUIRED', 400, 'Vui lòng nhập lý do từ chối (5-200 ký tự).');
      }
      bookingRepo.updateStatus(b.id, { status: STATUS.REJECTED, reason: r, decidedBy: manager.id, decidedAt: now.toISOString() });
      return { booking: toBookingDto(bookingRepo.findById(b.id)) };
    },

    // FR-05, BR-11, BR-12
    cancel: (user, id, now = new Date()) => {
      const b = getOr404(id);
      if (b.user_id !== user.id) throw new AppError('FORBIDDEN', 403, 'Bạn chỉ được hủy yêu cầu của mình.');
      if (![STATUS.PENDING, STATUS.APPROVED].includes(b.status) || hasStarted(b, now)) {
        throw new AppError('CANNOT_CANCEL', 409, 'Không thể hủy: yêu cầu đã kết thúc xử lý hoặc đã tới giờ sử dụng.');
      }
      bookingRepo.setStatus(b.id, STATUS.CANCELLED);
      return { booking: toBookingDto(bookingRepo.findById(b.id)) };
    },
  };
};
