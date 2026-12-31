import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { openDb } from '../src/db/connection.js';
import { createApp } from '../src/app.js';
import { bootstrapManager } from '../src/services/bootstrapService.js';
import { hashPassword } from '../src/utils/password.js';
import { addDays, toDateStr } from '../src/utils/time.js';

describe('Sprint 1: quản lý mới, hai SV và một GV trên DB trống', () => {
  it('phân quyền từ API, lọc lịch chờ và đã duyệt, bảo toàn chi tiết đơn riêng', async () => {
    const db = openDb(':memory:');
    try {
      const api = request(createApp(db));
      const temp = 'Test1' + randomUUID();
      const manager = { username: 'boss', email: 'boss@example.org', fullName: 'Quản lý', password: temp };
      bootstrapManager(db, manager);
      const login = async (username) => {
        const r = await api.post('/api/auth/login').send({ username, password: temp }).expect(200);
        return { Authorization: 'Bearer ' + r.body.token };
      };
      const initial = await login(manager.username);
      await api.get('/api/rooms').set(initial).expect(403);
      const changed = await api.post('/api/auth/change-password').set(initial)
        .send({ currentPassword: temp, newPassword: 'Replacement2' + randomUUID() }).expect(200);
      const supervisor = { Authorization: 'Bearer ' + changed.body.token };
      // Fixture riêng cho kiểm thử, không dùng seed demo.
      const insert = db.prepare('INSERT INTO users (username, full_name, role, password_hash) VALUES (?,?,?,?)');
      for (const name of ['student.a', 'student.b', 'teacher']) {
        insert.run(name, name === 'student.a' ? 'Chủ đơn riêng' : name, name === 'teacher' ? 'LECTURER' : 'STUDENT', hashPassword(temp));
      }
      db.exec("INSERT INTO rooms (code,name,capacity) VALUES ('P1','Phòng thử',25)");
      const a = await login('student.a'), b = await login('student.b'), lecturer = await login('teacher');
      const date = toDateStr(addDays(new Date(), 1));
      const slot = { start: '09:00', end: '10:00' };
      const purpose = 'Cuộc họp nội bộ riêng';
      const data = { ...slot, roomId: 1, date, attendees: 10, purpose };
      await api.get('/api/rooms').expect(401);
      await api.post('/api/bookings').set(supervisor).send(data).expect(403);
      const created = await api.post('/api/bookings').set(a).send(data).expect(201);
      const { id } = created.body.booking;
      const schedule = async (auth) => {
        const r = await api.get('/api/rooms').set(auth).query({ date, role: 'MANAGER' }).expect(200);
        expect(r.headers['cache-control']).toContain('no-store');
        return r.body.rooms[0].bookings;
      };
      for (const auth of [a, b, lecturer]) {
        expect(await schedule(auth)).toEqual([{ ...slot, status: 'PENDING' }]);
        for (const url of ['bookings/pending', 'bookings/history', 'stats/utilization']) {
          await api.get('/api/' + url).set(auth).expect(403);
        }
        for (const action of ['approve','reject']) {
          await api.post('/api/bookings/' + id + '/' + action).set(auth).send({ role: 'MANAGER' }).expect(403);
        }
      }
      expect(await schedule(supervisor)).toEqual([{
        ...slot, id, status: 'PENDING', purpose, user: { fullName: 'Chủ đơn riêng', role: 'STUDENT' },
      }]);
      await api.post('/api/bookings/' + id + '/approve').set(supervisor).expect(200);
      await api.post('/api/bookings/' + id + '/cancel').set(b).expect(403);
      for (const auth of [b, lecturer]) {
        expect(await schedule(auth)).toEqual([{ ...slot, status: 'APPROVED' }]);
        expect((await api.get('/api/bookings/mine').set(auth)).body.bookings).toEqual([]);
      }
      const mine = await api.get('/api/bookings/mine').set(a).expect(200);
      expect(mine.body.bookings[0]).toMatchObject({ id, purpose, status: 'APPROVED' });
    } finally {
      db.close();
    }
  });
});
