// FR-06: /api/suggestions
import { Router } from 'express';
import { ROLES } from '../config.js';
import { checkEquipment, checkSlotInput } from './validate.js';

export const suggestionRoutes = ({ suggestService }, { requireAuth, requireRole }) => {
  const r = Router();
  r.get('/', requireAuth, requireRole(ROLES.STUDENT, ROLES.LECTURER), (req, res) => {
    const query = { ...checkSlotInput(req.query), equipment: checkEquipment(req.query.equipment) };
    res.json(suggestService.suggest(query));
  });
  return r;
};
