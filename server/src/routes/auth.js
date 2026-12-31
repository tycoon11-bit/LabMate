// FR-01, FR-11: /api/auth
import { Router } from 'express';
import { AppError } from '../middleware/errors.js';

// A-04: định danh = username [a-z0-9.] hoặc email, 3-100 ký tự; mật khẩu 6-50 ký tự
const validLogin = ({ username, password } = {}) =>
  typeof username === 'string' &&
  username.trim().length >= 3 &&
  username.trim().length <= 100 &&
  (/^[a-z0-9.]+$/.test(username.trim()) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username.trim())) &&
  typeof password === 'string' &&
  password.length >= 6 &&
  password.length <= 50;

export const authRoutes = ({ authService }, { requireSession }) => {
  const r = Router();
  r.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  r.post('/login', (req, res) => {
    if (!validLogin(req.body)) {
      throw new AppError('VALIDATION_ERROR', 400, 'Vui lòng nhập tài khoản và mật khẩu.');
    }
    res.json(authService.login(req.body.username.trim(), req.body.password));
  });
  r.get('/me', requireSession, (req, res) => res.json({ user: req.user }));
  r.post('/logout', requireSession, (req, res) => {
    authService.logout(req.token);
    res.status(204).end();
  });
  // FR-11
  r.post('/change-password', requireSession, (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string' || !newPassword) {
      throw new AppError('VALIDATION_ERROR', 400, 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.');
    }
    res.json(authService.changePassword(req.user.id, currentPassword, newPassword));
  });
  return r;
};
