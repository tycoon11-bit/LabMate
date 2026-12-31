// Kiểm tra nền: health, seed idempotent, định dạng lỗi thống nhất
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { seed } from '../src/db/seed.js';
import { makeTestDb } from './helpers.js';

describe('Nền hệ thống', () => {
  it('GET /api/health trả 200 {status:"ok"}', async () => {
    const res = await request(createApp(makeTestDb())).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('seed chạy lại nhiều lần không lỗi, số bản ghi giữ nguyên', () => {
    const db = makeTestDb();
    const first = seed(db);
    const second = seed(db);
    expect(second).toEqual(first);
    expect(db.prepare('SELECT COUNT(*) c FROM rooms').get().c).toBe(5);
    expect(db.prepare('SELECT COUNT(*) c FROM bookings').get().c).toBe(first.bookings);
  });

  it('seed để trống P1 ngày mai 08:00-11:00 cho kịch bản demo', () => {
    const now = new Date();
    const db = makeTestDb(now);
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    const date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    const n = db
      .prepare(
        `SELECT COUNT(*) c FROM bookings b JOIN rooms r ON r.id = b.room_id
         WHERE r.code = 'P1' AND b.date = ? AND b.start_min < 660 AND b.end_min > 480`,
      )
      .get(date).c;
    expect(n).toBe(0);
  });

  it('đường dẫn không tồn tại trả lỗi đúng cấu trúc', async () => {
    const res = await request(createApp(makeTestDb())).get('/api/khong-co');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
  });
});
