// FR-01: đăng nhập, phiên, BR-10; FR-11: đổi mật khẩu
import crypto from 'node:crypto';
import { AppError } from '../middleware/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

// A-09: chỉ trả trường công khai, không bao giờ trả password_hash
export const toPublicUser = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email || null,
  fullName: u.full_name,
  role: u.role,
  mustChangePassword: Boolean(u.must_change_password),
});

// A-27: 8-50 ký tự, có chữ và số
export const isStrong = (p) => p.length >= 8 && p.length <= 50 && /[A-Za-z]/.test(p) && /\d/.test(p);

export const makeAuthService = ({ db, userRepo, sessionRepo }) => ({
  login: (login, password, now = new Date()) => {
    const user = userRepo.findByLogin(login);
    // BR-10: sai tài khoản hay sai mật khẩu đều trả cùng một lỗi
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Sai tài khoản hoặc mật khẩu.');
    }
    const token = crypto.randomUUID(); // A-06
    db.transaction(() => {
      if (userRepo.findById(user.id)?.password_hash !== user.password_hash) {
        throw new AppError('INVALID_CREDENTIALS', 401, 'Sai tài khoản hoặc mật khẩu.');
      }
      sessionRepo.create(token, user.id, now);
    }).immediate();
    return { token, user: toPublicUser(user) };
  },

  authenticate: (token, now = new Date(), active = true) => {
    const user = sessionRepo.findUserByToken(token, now, active);
    return user ? toPublicUser(user) : null;
  },

  logout: (token) => {
    sessionRepo.delete(token);
  },

  // FR-11
  changePassword: (userId, currentPassword, newPassword) => {
    const user = userRepo.findById(userId);
    if (!verifyPassword(currentPassword, user.password_hash)) {
      throw new AppError('WRONG_PASSWORD', 400, 'Mật khẩu hiện tại không đúng.');
    }
    if (!isStrong(newPassword)) throw new AppError('WEAK_PASSWORD', 400, 'Mật khẩu mới phải 8-50 ký tự, có cả chữ và số.');
    if (newPassword === currentPassword) throw new AppError('SAME_PASSWORD', 400, 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    const newHash = hashPassword(newPassword);
    return db.transaction(() => {
      if (userRepo.findById(user.id)?.password_hash !== user.password_hash) {
        throw new AppError('UNAUTHORIZED', 401, 'Vui lòng đăng nhập lại.');
      }
      userRepo.updatePassword(user.id, newHash);
      sessionRepo.revokeAll(user.id);
      const token = crypto.randomUUID();
      sessionRepo.create(token, user.id, new Date());
      return { token, user: toPublicUser(userRepo.findById(user.id)) };
    }).immediate();
  },
});
