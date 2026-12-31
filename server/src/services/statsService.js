// FR-08: tỷ lệ sử dụng phòng (A-19)
import { notImplemented } from '../middleware/errors.js';

export const makeStatsService = ({ roomRepo, bookingRepo }) => ({
  utilization: (from, to, now = new Date()) => {
    throw notImplemented('FR-08');
  },
});
