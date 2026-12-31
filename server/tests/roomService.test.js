// FR-02: AC-02.1, AC-02.2
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { addDays, toDateStr } from '../src/utils/time.js';
import { makeTestDb, pw } from './helpers.js';

const app = createApp(makeTestDb());
const login = async (username) =>
  (await request(app).post('/api/auth/login').send({ username, password: pw(username) })).body.token;

describe('GET /api/rooms (FR-02)', () => {
  it('AC-02.1: ngày mai có 5 phòng, P1 trống 08-11, P3 có 2 PENDING; không lộ username', async () => {
    const token = await login('sv.an');
    const date = toDateStr(addDays(new Date(), 1));
    const res = await request(app).get('/api/rooms').query({ date }).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.date).toBe(date);
    expect(res.body.rooms.map((r) => r.code)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5']);
    const p1 = res.body.rooms[0];
    expect(p1.bookings.filter((b) => b.start < '11:00' && b.end > '08:00')).toHaveLength(0);
    const p3 = res.body.rooms[2];
    expect(p3.bookings.filter((b) => b.status === 'PENDING')).toHaveLength(2);
    expect(res.text).not.toMatch(/username|password|REJECTED|CANCELLED/);
  });

  it('AC-02.2: sai định dạng ngày → 400 VALIDATION_ERROR', async () => {
    const token = await login('sv.an');
    const res = await request(app).get('/api/rooms?date=04-11-2026').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'VALIDATION_ERROR', message: 'Ngày không hợp lệ (định dạng YYYY-MM-DD).' });
  });

  it('không có token → 401', async () => {
    expect((await request(app).get('/api/rooms')).status).toBe(401);
  });
});
