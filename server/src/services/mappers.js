// Chuyển bản ghi DB sang JSON theo spec (mục B quy ước chung, A-09)
import { fromMin } from '../utils/time.js';

export const ddmm = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

export const toBookingDto = (b) => ({
  id: b.id,
  room: { id: b.room_id, code: b.room_code, name: b.room_name },
  user: { id: b.user_id, fullName: b.user_full_name, role: b.user_role },
  date: b.date,
  start: fromMin(b.start_min),
  end: fromMin(b.end_min),
  attendees: b.attendees,
  purpose: b.purpose,
  status: b.status,
  reason: b.reason,
  createdAt: b.created_at,
  decidedAt: b.decided_at,
  decider: b.decider_full_name ? { fullName: b.decider_full_name } : null, // A-23: chỉ họ tên QL
});

export const toRoomDto = (r) => ({ id: r.id, code: r.code, name: r.name, capacity: r.capacity, equipment: r.equipment });
