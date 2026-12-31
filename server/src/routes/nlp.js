// FR-07: /api/nlp
import { Router } from 'express';
import { ROLES } from '../config.js';
import { fail } from './validate.js';

export const nlpRoutes = ({ nlpService }, { requireAuth, requireRole }) => {
  const r = Router();
  r.post('/parse', requireAuth, requireRole(ROLES.STUDENT, ROLES.LECTURER), async (req, res) => {
    const text = (req.body || {}).text;
    if (typeof text !== 'string' || text.trim().length < 3 || text.length > 200) {
      fail('Vui lòng nhập câu yêu cầu (3-200 ký tự).');
    }
    res.json(await nlpService.parseSmart(text.trim()));
  });
  return r;
};
