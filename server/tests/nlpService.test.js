// FR-06 (AC-06.1..06.3), FR-07 (AC-07.1..07.3). now = Thứ 3, 03/11/2026 07:30
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp, makeServices } from '../src/app.js';
import { makeTestDb, pw } from './helpers.js';

const NOW = new Date(2026, 10, 3, 7, 30);
const db = makeTestDb(NOW);
const { nlpService, suggestService } = makeServices(db);
const parse = (text) => nlpService.parse(text, NOW);

describe('FR-07 phân tích câu', () => {
  it('AC-07.1: "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu"', () => {
    const r = parse('Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu');
    expect(r.parsed).toEqual({ date: '2026-11-12', start: '08:00', end: '10:00', attendees: 30, equipment: ['projector'] });
    expect(r.missing).toEqual([]);
    expect(r.suggestions.map((s) => s.code)).toEqual(['P3', 'P1', 'P2']);
  });
  it('AC-07.2: "ngày mai 30 người" → thiếu giờ, không gợi ý', () => {
    const r = parse('ngày mai 30 người');
    expect(r.parsed.date).toBe('2026-11-04');
    expect(r.missing).toEqual(['start', 'end']);
    expect(r.suggestions).toEqual([]);
  });
  it('"ngày mai chiều 2h 10 người" → 14:00-16:00', () => {
    expect(parse('ngày mai chiều 2h 10 người').parsed).toMatchObject({ start: '14:00', end: '16:00', attendees: 10 });
  });
  it('"thứ 5" không có "tuần sau" = Thứ 5 gần nhất; "từ 8h30 đến 10h"; dd/mm; bảng trắng', () => {
    const r = parse('thứ năm từ 8h30 đến 10h 5 bạn cần bảng và tivi');
    expect(r.parsed).toMatchObject({ date: '2026-11-05', start: '08:30', end: '10:00', attendees: 5 });
    expect(r.parsed.equipment.sort()).toEqual(['tv', 'whiteboard']);
    expect(parse('12/11 9:00-11:00 20 sinh viên').parsed).toMatchObject({ date: '2026-11-12', start: '09:00', end: '11:00', attendees: 20 });
  });
  it('không nhận ra gì → missing đủ 4 trường', () => {
    expect(parse('xin chào').missing).toEqual(['date', 'start', 'end', 'attendees']);
  });
});

describe('FR-06 gợi ý phòng', () => {
  it('AC-06.1: ngày mai 08-10, 30 người + máy chiếu → P3, P1, P2', () => {
    const r = suggestService.suggest({ date: '2026-11-04', start: '08:00', end: '10:00', attendees: 30, equipment: ['projector'] }, NOW);
    expect(r.rooms.map((x) => x.code)).toEqual(['P3', 'P1', 'P2']);
  });
  it('AC-06.2: phòng có lịch duyệt trùng bị loại (P4 ngày mai 08-10 đã duyệt)', () => {
    const r = suggestService.suggest({ date: '2026-11-04', start: '08:00', end: '10:00', attendees: 5, equipment: [] }, NOW);
    expect(r.rooms.map((x) => x.code)).not.toContain('P4');
  });
  it('không có phòng → rooms rỗng + message', () => {
    const r = suggestService.suggest({ date: '2026-11-04', start: '08:00', end: '10:00', attendees: 60, equipment: [] }, NOW);
    expect(r).toEqual({ rooms: [], message: 'Không có phòng phù hợp, hãy thử khung giờ khác.' });
  });
});

describe('API FR-06, FR-07', () => {
  const app = createApp(makeTestDb());
  const auth = async () => ({
    Authorization: `Bearer ${(await request(app).post('/api/auth/login').send({ username: 'sv.an', password: pw('sv.an') })).body.token}`,
  });
  it('AC-06.3: equipment=laser → 400', async () => {
    const res = await request(app)
      .get('/api/suggestions')
      .query({ date: '2030-01-01', start: '08:00', end: '10:00', attendees: 10, equipment: 'laser' })
      .set(await auth());
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'VALIDATION_ERROR', message: 'Mã thiết bị không hợp lệ: laser' });
  });
  it('AC-07.3: text rỗng → 400', async () => {
    const res = await request(app).post('/api/nlp/parse').set(await auth()).send({ text: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Vui lòng nhập câu yêu cầu (3-200 ký tự).');
  });
});
