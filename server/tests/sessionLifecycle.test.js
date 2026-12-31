import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp, makeServices } from '../src/app.js';
import { makeTestDb, pw } from './helpers.js';

describe('M01: vòng đời phiên', () => {
  const db = makeTestDb();
  const { authService } = makeServices(db);
  const app = createApp(db);
  const at = (minutes) => new Date(Date.UTC(2026, 11, 1, 0, minutes));
  const login = () => authService.login('sv.an', pw('sv.an'), at(0)).token;

  it('chỉ lưu hash, không gia hạn khi polling nền', async () => {
    const token = login();
    expect(db.prepare('SELECT token FROM sessions').get().token).toMatch(/^[a-f0-9]{64}$/);
    expect(authService.authenticate(token, at(29), false)).toBeTruthy();
    expect(authService.authenticate(token, at(30))).toBeNull();
    const fresh = authService.login('sv.an', pw('sv.an')).token;
    db.exec('UPDATE sessions SET last_seen_ms=last_seen_ms-10000');
    const lastSeen = () => db.prepare('SELECT MAX(last_seen_ms) t FROM sessions').get().t;
    const before = lastSeen();
    await request(app).get('/api/rooms').set('Authorization', 'Bearer ' + fresh).set('X-LabMate-Background', '1').expect(200);
    expect(lastSeen()).toBe(before);
  });
  it('có hoạt động vẫn hết hạn tuyệt đối sau 12 giờ', () => {
    const token = login();
    for (let min = 20; min < 720; min += 20) expect(authService.authenticate(token, at(min))).toBeTruthy();
    expect(authService.authenticate(token, at(720))).toBeNull();
  });
  it('đổi mật khẩu thu hồi cả hai phiên cũ, cấp phiên mới, giữ phiên tài khoản khác', async () => {
    const enter = (name) => authService.login(name, pw(name)).token;
    const a = enter('sv.an'), b = enter('sv.an'), c = enter('sv.binh');
    const res = await request(app).post('/api/auth/change-password').set('Authorization', 'Bearer ' + a)
      .send({ currentPassword: pw('sv.an'), newPassword: 'TestChanged901' }).expect(200);
    for (const token of [a,b]) expect(authService.authenticate(token)).toBeNull();
    expect(authService.authenticate(res.body.token).username).toBe('sv.an');
    expect(authService.authenticate(c).username).toBe('sv.binh');
  });
});
