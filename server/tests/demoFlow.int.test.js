// Integration test luồng demo chính (spec mục E-2): API thật trên DB seed, D = ngày mai
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { addDays, toDateStr } from '../src/utils/time.js';
import { makeTestDb, pw } from './helpers.js';

describe('Luồng demo: A đặt P1 08-10 → QL duyệt → B đặt 09-11 bị từ chối', () => {
  const app = createApp(makeTestDb());
  const D = toDateStr(addDays(new Date(), 1));
  const login = async (username) => {
    const res = await request(app).post('/api/auth/login').send({ username, password: pw(username) });
    expect(res.status).toBe(200);
    return { Authorization: `Bearer ${res.body.token}` };
  };

  it('chạy đủ 10 bước', async () => {
    // 1
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
    // 2
    const a = await login('sv.an');
    // 3
    const rooms = await request(app).get('/api/rooms').query({ date: D }).set(a);
    expect(rooms.status).toBe(200);
    expect(rooms.body.rooms).toHaveLength(5);
    const p1 = rooms.body.rooms.find((r) => r.code === 'P1');
    expect(p1.bookings.filter((b) => b.start < '11:00' && b.end > '08:00')).toHaveLength(0);
    // 4
    const created = await request(app)
      .post('/api/bookings')
      .set(a)
      .send({ roomId: p1.id, date: D, start: '08:00', end: '10:00', attendees: 30, purpose: 'Ôn thi CCNA' });
    expect(created.status).toBe(201);
    expect(created.body.booking.status).toBe('PENDING');
    const X = created.body.booking.id;
    // 5
    const ql = await login('ql.lan');
    const pending = await request(app).get('/api/bookings/pending').set(ql);
    expect(pending.status).toBe(200);
    expect(pending.body.bookings.map((b) => b.id)).toContain(X);
    // 6
    const approved = await request(app).post(`/api/bookings/${X}/approve`).set(ql);
    expect(approved.status).toBe(200);
    expect(approved.body.booking.status).toBe('APPROVED');
    // 7
    const mine = await request(app).get('/api/bookings/mine').set(a);
    expect(mine.body.bookings.find((b) => b.id === X).status).toBe('APPROVED');
    // 8
    const b = await login('sv.binh');
    const conflict = await request(app)
      .post('/api/bookings')
      .set(b)
      .send({ roomId: p1.id, date: D, start: '09:00', end: '11:00', attendees: 20, purpose: 'Họp nhóm' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('BOOKING_CONFLICT');
    // 9
    expect((await request(app).post(`/api/bookings/${X}/approve`).set(b)).status).toBe(403);
    // 10
    const rej = await request(app).post(`/api/bookings/${X}/reject`).set(ql).send({ reason: '' });
    expect(rej.status).toBe(409);
    expect(rej.body.error.code).toBe('INVALID_STATUS');
  });

  it('demo bước 4-5 (spec C): đặt bằng câu → gợi ý P3 → gửi; duyệt GV P3 → SV trùng giờ tự bị từ chối', async () => {
    const b = await login('sv.binh');
    const nlp = await request(app).post('/api/nlp/parse').set(b).send({ text: 'Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu' });
    expect(nlp.status).toBe(200);
    expect(nlp.body.missing).toEqual([]);
    expect(nlp.body.parsed).toMatchObject({ start: '08:00', end: '10:00', attendees: 30, equipment: ['projector'] });
    const top = nlp.body.suggestions[0];
    expect(top.code).toBe('P3');
    const { date, start, end, attendees } = nlp.body.parsed;
    const sent = await request(app).post('/api/bookings').set(b).send({ roomId: top.id, date, start, end, attendees, purpose: 'Seminar nhóm nghiên cứu' });
    expect(sent.status).toBe(201);

    const ql = await login('ql.lan');
    const pending = (await request(app).get('/api/bookings/pending').set(ql)).body.bookings;
    expect(pending[0].id).toBe(sent.body.booking.id); // BR-08: mới gửi lên đầu
    const gv = pending.find((x) => x.room.code === 'P3' && x.user.role === 'LECTURER' && x.overlapCount > 0);
    const ok = await request(app).post(`/api/bookings/${gv.id}/approve`).set(ql);
    expect(ok.status).toBe(200);
    expect(ok.body.autoRejected).toEqual([{ id: expect.any(Number), reason: 'Ưu tiên lịch giảng dạy' }]); // BR-09
  });

  it('input sai ở route → 400 VALIDATION_ERROR', async () => {
    const a = await login('sv.an');
    const res = await request(app).post('/api/bookings').set(a).send({ roomId: 1, date: D, start: '08:00', end: '10:00', attendees: 0, purpose: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'VALIDATION_ERROR', message: 'Sĩ số phải là số nguyên từ 1 đến 200.' });
    const ql = await login('ql.lan');
    expect((await request(app).post('/api/bookings').set(ql).send({})).status).toBe(403);
    expect((await request(app).get('/api/bookings/mine').set(ql)).status).toBe(403);
  });
});
