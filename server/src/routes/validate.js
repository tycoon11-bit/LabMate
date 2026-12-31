// Kiểm tra định dạng input ở tầng routes (không tin dữ liệu client). Lỗi: 400 VALIDATION_ERROR.
import { AppError } from '../middleware/errors.js';
import { config, EQUIPMENT } from '../config.js';
import { isValidDateStr, isValidTimeStr } from '../utils/time.js';

export const fail = (message) => {
  throw new AppError('VALIDATION_ERROR', 400, message);
};

export const parseId = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) fail('Mã yêu cầu không hợp lệ.');
  return n;
};

export const checkDate = (v) => {
  if (!isValidDateStr(v)) fail('Ngày không hợp lệ (định dạng YYYY-MM-DD).');
  return v;
};

const checkTime = (v, label) => {
  if (!isValidTimeStr(v)) fail(`${label} không hợp lệ (định dạng HH:mm).`);
  return v;
};

// A-08: số nguyên 1-200; nhận cả chuỗi số từ query string
const checkAttendees = (v) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (!Number.isInteger(n) || n < 1 || n > config.booking.maxAttendees) {
    fail(`Sĩ số phải là số nguyên từ 1 đến ${config.booking.maxAttendees}.`);
  }
  return n;
};

// date, start, end, attendees: dùng chung FR-03 và FR-06
export const checkSlotInput = (src = {}) => ({
  date: checkDate(src.date),
  start: checkTime(src.start, 'Giờ bắt đầu'),
  end: checkTime(src.end, 'Giờ kết thúc'),
  attendees: checkAttendees(src.attendees),
});

// FR-03 input
export const checkBookingInput = (body = {}) => {
  const roomId = Number(body.roomId);
  if (!Number.isInteger(roomId) || roomId <= 0) fail('Phòng không hợp lệ.');
  const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';
  if (purpose.length < 3 || purpose.length > 200) fail('Mục đích phải từ 3 đến 200 ký tự.');
  return { roomId, ...checkSlotInput(body), purpose };
};

// FR-06: danh sách mã thiết bị cách nhau dấu phẩy (A-16)
export const checkEquipment = (v) => {
  if (v == null || v === '') return [];
  if (typeof v !== 'string') fail('Danh sách thiết bị không hợp lệ.');
  const codes = [...new Set(v.split(',').map((s) => s.trim()).filter(Boolean))];
  const bad = codes.find((c) => !EQUIPMENT[c]);
  if (bad) fail(`Mã thiết bị không hợp lệ: ${bad.slice(0, 30)}`);
  return codes;
};
