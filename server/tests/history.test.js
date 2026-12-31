// FR-10: AC-10.1..10.3
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { addDays, toDateStr } from '../src/utils/time.js';
import { makeTestDb, pw } from './helpers.js';

describe('GET /api/bookings/history (FR-10)', () => {
  const app = createApp(makeTestDb());
  const D = toDateStr(addDays(new Date(), 1));
  const login = async (username) => ({
    Authorization: `Bearer ${(await request(app).post('/api/auth/login').send({ username, password: pw(username) })).body.token}`,
  });
  const book = async (auth, start, end) =>
    (await request(app).post('/api/bookings').set(auth).send({ roomId: 1, date: D, start, end, attendees: 10, purpose: 'Họp nhóm' })).body.booking.id;

  it('AC-10.1, AC-10.2: QL thấy yêu cầu vừa xử lý ở đầu, lọc được theo trạng thái', async () => {
    const ql = await login('ql.lan');
    const x = await book(await login('sv.an'), '08:00', '09:00');
    const y = await book(await login('sv.binh'), '09:00', '10:00');
    await request(app).post(`/api/bookings/${x}/approve`).set(ql);
    await new Promise((r) => setTimeout(r, 5)); // decided_at khác nhau
    await request(app).post(`/api/bookings/${y}/reject`).set(ql).send({ reason: 'Phòng đang bảo trì' });

    const all = await request(app).get('/api/bookings/history').set(ql);
    expect(all.status).toBe(200);
    expect(all.body.bookings.slice(0, 2).map((b) => b.id)).toEqual([y, x]);
    expect(all.body.bookings.some((b) => b.status === 'PENDING')).toBe(false);
    expect(all.body.bookings[0]).toMatchObject({ reason: 'Phòng đang bảo trì', decider: { fullName: 'Phạm Thị Lan' } });
    expect(all.text).not.toMatch(/username|password/);

    const rejected = await request(app).get('/api/bookings/history?status=REJECTED').set(ql);
    expect(rejected.body.bookings.every((b) => b.status === 'REJECTED')).toBe(true);
    expect(rejected.body.bookings[0].id).toBe(y);
  });

  it('AC-10.3: SV → 403; status sai → 400', async () => {
    expect((await request(app).get('/api/bookings/history').set(await login('sv.an'))).status).toBe(403);
    const res = await request(app).get('/api/bookings/history?status=PENDING').set(await login('ql.lan'));
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'VALIDATION_ERROR', message: 'Trạng thái không hợp lệ.' });
  });
});
