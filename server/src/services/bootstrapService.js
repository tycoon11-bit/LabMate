// PB-03: Không cung cấp route HTTP cho thao tác khởi tạo này.
import { makeUserRepo } from '../repositories/userRepo.js';
import { hashPassword } from '../utils/password.js';
import { AppError } from '../middleware/errors.js';
import { isStrong } from './authService.js';

export function bootstrapManager(db, input) {
  const clean = (value) => typeof value === 'string' ? value.trim() : '';
  const username = clean(input?.username);
  const fullName = clean(input?.fullName);
  const email = clean(input?.email).toLowerCase();
  if (!/^[a-z0-9.]{3,100}$/.test(username) || !fullName || fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    throw new AppError('INVALID_PROFILE', 400, 'Kiểm tra tên tài khoản, họ tên và email.');
  }
  if (typeof input.password !== 'string' || !isStrong(input.password)) {
    throw new AppError('WEAK_PASSWORD', 400, 'Mật khẩu tạm cần 8–50 ký tự, có chữ và số.');
  }
  const repo = makeUserRepo(db);
  const hash = hashPassword(input.password);
  db.transaction(() => {
    if (repo.hasManager()) throw new AppError('ALREADY_INITIALIZED', 409, 'Đã có quản lý. Không thay đổi tài khoản.');
    if (repo.findByLogin(username) || repo.findByLogin(email)) {
      throw new AppError('DUPLICATE_IDENTITY', 409, 'Tên tài khoản hoặc email đã được sử dụng.');
    }
    repo.insertManager({ username, email, fullName }, hash);
  }).immediate();
}
