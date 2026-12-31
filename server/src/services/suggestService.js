// FR-06: gợi ý phòng trống phù hợp sĩ số + thiết bị (A-18)
import { STATUS } from '../config.js';
import { checkSlot } from './bookingService.js';
import { toRoomDto } from './mappers.js';

export const makeSuggestService = ({ roomRepo, bookingRepo }) => ({
  suggest: ({ date, start, end, attendees, equipment = [] }, now = new Date()) => {
    const { startMin, endMin } = checkSlot({ date, start, end }, now); // BR-01, BR-02
    const count = (roomId, status) => bookingRepo.findOverlapping(roomId, date, startMin, endMin, status).length;
    const rooms = roomRepo
      .findAll()
      .filter((r) => r.capacity >= attendees && equipment.every((e) => r.equipment.includes(e)))
      .filter((r) => count(r.id, STATUS.APPROVED) === 0) // BR-04
      .map((r) => ({ ...toRoomDto(r), pendingOverlapCount: count(r.id, STATUS.PENDING) }))
      .sort((a, b) => a.capacity - b.capacity || a.pendingOverlapCount - b.pendingOverlapCount);
    return rooms.length ? { rooms } : { rooms, message: 'Không có phòng phù hợp, hãy thử khung giờ khác.' };
  },
});
