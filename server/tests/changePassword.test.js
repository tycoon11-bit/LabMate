// FR-11: đăng nhập bằng email, bắt đổi mật khẩu lần đầu (A-26), đổi mật khẩu (A-27). AC-11.1..11.3
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { makeTestDb } from './helpers.js';

describe('FR-11 đổi mật khẩu', () => {
  const app = createApp(makeTestDb(new Date(), { forcePasswordChange: true }));
  const login = (username, password) => request(app).post('/api/auth/login').send({ username, password });
  const change = (auth, currentPassword, newPassword) =>
    request(app).post('/api/auth/change-password').set(auth).send({ currentPassword, newPassword });

  it('AC-11.1: đăng nhập bằng email (ví dụ người dùng) → bắt đổi mật khẩu, API khác bị chặn', async () => {
    const res = await login('dung@gmail.com', 'sinhvien@fpt');
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'sv.dung', role: 'STUDENT', mustChangePassword: true });
    const auth = { Authorization: `Bearer ${res.body.token}` };
    const blocked = await request(app).get('/api/rooms').set(auth);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toEqual({ code: 'PASSWORD_CHANGE_REQUIRED', message: 'Vui lòng đổi mật khẩu trước khi sử dụng.' });
    expect((await request(app).get('/api/auth/me').set(auth)).status).toBe(200); // /me vẫn được
  });

  it('email GV (ví dụ người dùng), không phân biệt hoa thường', async () => {
    const res = await login('AnBD2@gmail.com', 'adbd2@gv.fpt.edu');
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ role: 'LECTURER', email: 'anbd2@gmail.com', mustChangePassword: true });
  });

  it('QL không bị bắt đổi mật khẩu', async () => {
    expect((await login('ql.lan', '123456')).body.user.mustChangePassword).toBe(false);
  });

  it('AC-11.3: sai mật khẩu hiện tại / mật khẩu yếu / trùng cũ / thiếu trường', async () => {
    const auth = { Authorization: `Bearer ${(await login('binh.tt@gmail.com', 'sinhvien@fpt')).body.token}` };
    expect((await change(auth, 'sai-mat-khau', 'Binh2026moi')).body.error.code).toBe('WRONG_PASSWORD');
    expect((await change(auth, 'sinhvien@fpt', 'abc')).body.error).toEqual({
      code: 'WEAK_PASSWORD',
      message: 'Mật khẩu mới phải 8-50 ký tự, có cả chữ và số.',
    });
    expect((await change(auth, 'sinhvien@fpt', 'chicochu')).body.error.code).toBe('WEAK_PASSWORD');
    expect((await request(app).post('/api/auth/change-password').set(auth).send({})).body.error.code).toBe('VALIDATION_ERROR');
  });

  it('AC-11.2: đổi thành công → dùng được API; mật khẩu cũ hết hiệu lực', async () => {
    const auth = { Authorization: `Bearer ${(await login('dung@gmail.com', 'sinhvien@fpt')).body.token}` };
    const ok = await change(auth, 'sinhvien@fpt', 'Dung2026moi');
    expect(ok.status).toBe(200);
    expect(ok.body.user.mustChangePassword).toBe(false);
    expect(ok.text).not.toMatch(/password_hash|Dung2026moi/);
    expect((await request(app).get('/api/rooms').set(auth)).status).toBe(401);
    auth.Authorization = 'Bearer ' + ok.body.token;
    expect((await request(app).get('/api/rooms').set(auth)).status).toBe(200);
    expect((await login('dung@gmail.com', 'sinhvien@fpt')).status).toBe(401);
    expect((await login('dung@gmail.com', 'Dung2026moi')).status).toBe(200);
    // Đã đổi rồi thì đổi lại trùng mật khẩu hiện tại bị chặn
    expect((await change(auth, 'Dung2026moi', 'Dung2026moi')).body.error.code).toBe('SAME_PASSWORD');
  });
});
