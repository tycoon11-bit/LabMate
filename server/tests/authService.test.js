// FR-01, BR-10: unit test service + AC-01.1..01.3 qua API
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp, makeServices } from '../src/app.js';
import { makeTestDb, pw } from './helpers.js';

describe('authService (FR-01)', () => {
  const { authService } = makeServices(makeTestDb());

  it('đăng nhập đúng trả token + user công khai, không có mật khẩu', () => {
    const r = authService.login('sv.an', pw('sv.an'));
    expect(r.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.user).toEqual({
      id: expect.any(Number),
      username: 'sv.an',
      email: 'an.nv@gmail.com',
      fullName: 'Nguyễn Văn An',
      role: 'STUDENT',
      mustChangePassword: false,
    });
    expect(JSON.stringify(r)).not.toMatch(/password_hash|sinhvien@fpt/);
  });

  it('BR-10: sai mật khẩu và sai tài khoản trả cùng một lỗi', () => {
    const errOf = (u, p) => {
      try {
        authService.login(u, p);
      } catch (e) {
        return { code: e.code, status: e.status, message: e.message };
      }
    };
    const wrongPass = errOf('sv.an', 'sai123');
    expect(wrongPass).toEqual({ code: 'INVALID_CREDENTIALS', status: 401, message: 'Sai tài khoản hoặc mật khẩu.' });
    expect(errOf('khong.co', '123456')).toEqual(wrongPass);
  });

  it('authenticate theo token; logout thì token mất hiệu lực', () => {
    const { token } = authService.login('ql.lan', pw('ql.lan'));
    expect(authService.authenticate(token).role).toBe('MANAGER');
    authService.logout(token);
    expect(authService.authenticate(token)).toBeNull();
  });
});

describe('API /api/auth (AC-01)', () => {
  const app = createApp(makeTestDb());

  it('AC-01.1: login sv.an/123456 → 200, role STUDENT, có token, không có mật khẩu', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'sv.an', password: pw('sv.an') });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('STUDENT');
    expect(res.body.token).toBeTruthy();
    expect(res.text).not.toMatch(/password_hash|sinhvien@fpt/);
  });

  it('AC-01.2: sai mật khẩu → 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'sv.an', password: 'sai123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('thiếu trường → 400 VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'sv.an' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'VALIDATION_ERROR', message: 'Vui lòng nhập tài khoản và mật khẩu.' });
  });

  it('AC-01.3: logout rồi gọi /me bằng token cũ → 401 UNAUTHORIZED', async () => {
    const { body } = await request(app).post('/api/auth/login').send({ username: 'sv.binh', password: pw('sv.binh') });
    const auth = { Authorization: `Bearer ${body.token}` };
    expect((await request(app).get('/api/auth/me').set(auth)).body.user.username).toBe('sv.binh');
    expect((await request(app).post('/api/auth/logout').set(auth)).status).toBe(204);
    const res = await request(app).get('/api/auth/me').set(auth);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
