// FR-08: /api/stats
import { Router } from 'express';
import { ROLES } from '../config.js';

export const statsRoutes = ({ statsService }, { requireAuth, requireRole }) => {
  const r = Router();
  r.get('/utilization', requireAuth, requireRole(ROLES.MANAGER), (req, res) =>
    res.json(statsService.utilization(req.query.from, req.query.to)),
  );
  return r;
};
