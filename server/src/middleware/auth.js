// FR-01, BR-10, BR-11: xác thực Bearer token và kiểm tra vai trò; A-26: bắt đổi mật khẩu lần đầu
import { AppError } from './errors.js';

export const makeAuthMiddleware = (authService) => {
  const authenticate = (req) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const user = token ? authService.authenticate(token, new Date(), req.get('X-LabMate-Background') !== '1') : null;
    if (!user) throw new AppError('UNAUTHORIZED', 401, 'Vui lòng đăng nhập lại.');
    req.user = user;
    req.token = token;
  };

  // Mọi API nghiệp vụ: chặn khi chưa đổi mật khẩu lần đầu
  const requireAuth = (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    authenticate(req);
    if (req.user.mustChangePassword) {
      throw new AppError('PASSWORD_CHANGE_REQUIRED', 403, 'Vui lòng đổi mật khẩu trước khi sử dụng.');
    }
    next();
  };

  // /auth/me, /auth/logout, /auth/change-password: cho phép cả khi chưa đổi mật khẩu
  const requireSession = (req, res, next) => {
    authenticate(req);
    next();
  };

  const requireRole = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      throw new AppError('FORBIDDEN', 403, 'Bạn không có quyền thực hiện thao tác này.');
    }
    next();
  };

  return { requireAuth, requireSession, requireRole };
};
