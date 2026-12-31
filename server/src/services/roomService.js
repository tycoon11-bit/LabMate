// FR-02: danh sách phòng + lịch theo ngày (A-10: chỉ APPROVED, PENDING; không lộ username/id người đặt)
import { ROLES, STATUS } from '../config.js';
import { fromMin } from '../utils/time.js';
import { toRoomDto } from './mappers.js';

export const makeRoomService = ({ roomRepo, bookingRepo }) => ({
  getSchedule: (date, viewer) => {
    const bookings = bookingRepo.findByDateAndStatuses(date, [STATUS.APPROVED, STATUS.PENDING]);
    const rooms = roomRepo.findAll().map((r) => ({
      ...toRoomDto(r),
      bookings: bookings
        .filter((b) => b.room_id === r.id)
        .map((b) => {
          const slot = { start: fromMin(b.start_min), end: fromMin(b.end_min), status: b.status };
          if (viewer?.role !== ROLES.MANAGER) return slot;
          return {
            ...slot,
            id: b.id,
            purpose: b.purpose,
            user: { fullName: b.user_full_name, role: b.user_role },
          };
        }),
    }));
    return { date, rooms };
  },
});
