// FR-03, FR-04, FR-05: /api/bookings
import { Router } from 'express';
import { ROLES } from '../config.js';
import { checkBookingInput, fail, parseId } from './validate.js';

export const bookingRoutes = ({ bookingService }, { requireAuth, requireRole }) => {
  const r = Router();
  const requester = requireRole(ROLES.STUDENT, ROLES.LECTURER);
  const manager = requireRole(ROLES.MANAGER);

  r.use(requireAuth);
  r.post('/', requester, (req, res) => res.status(201).json(bookingService.create(req.user, checkBookingInput(req.body))));
  r.get('/mine', requester, (req, res) => res.json({ bookings: bookingService.listMine(req.user) }));
  r.get('/pending', manager, (req, res) => res.json({ bookings: bookingService.listPending() }));
  // FR-10
  r.get('/history', manager, (req, res) => {
    const { status } = req.query;
    if (status && !['APPROVED', 'REJECTED', 'CANCELLED'].includes(status)) fail('Trạng thái không hợp lệ.');
    res.json({ bookings: bookingService.listHistory(status) });
  });
  r.post('/:id/approve', manager, (req, res) => res.json(bookingService.approve(req.user, parseId(req.params.id))));
  r.post('/:id/reject', manager, (req, res) =>
    res.json(bookingService.reject(req.user, parseId(req.params.id), (req.body || {}).reason)),
  );
  r.post('/:id/cancel', requester, (req, res) => res.json(bookingService.cancel(req.user, parseId(req.params.id))));
  return r;
};
