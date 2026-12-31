// FR-02: /api/rooms
import { Router } from 'express';
import { ROLES } from '../config.js';
import { toDateStr } from '../utils/time.js';
import { checkDate } from './validate.js';

export const roomRoutes = ({ roomService }, { requireAuth, requireRole }) => {
  const r = Router();
  const canRead = requireRole(ROLES.STUDENT, ROLES.LECTURER, ROLES.MANAGER);
  r.get('/', requireAuth, canRead, (req, res) => {
    const date = req.query.date ? checkDate(req.query.date) : toDateStr(new Date());
    res.json(roomService.getSchedule(date, req.user));
  });
  return r;
};
