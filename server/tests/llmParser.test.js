// FR-07 (A-28): server kiểm tra JSON của LLM và tự tính ngày; LLM lỗi thì dùng regex.
// LLM được giả lập, không cần model thật. now = Thứ 3, 03/11/2026 07:30
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp, makeServices } from '../src/app.js';
import { toParsed, extractJson, makeLlmParser } from '../src/services/llmParser.js';
import { makeTestDb, pw } from './helpers.js';

const NOW = new Date(2026, 10, 3, 7, 30);
const day = (o) => ({ weekday: null, next_week: false, day: null, month: null, ...o });

describe('A-28 toParsed: tính ngày và kiểm tra trường', () => {
  it('thứ 5 tuần sau → 12/11; thứ 5 → 05/11; chủ nhật tuần sau → 15/11', () => {
    expect(toParsed({ day: day({ type: 'weekday', weekday: 5, next_week: true }) }, NOW).date).toBe('2026-11-12');
    expect(toParsed({ day: day({ type: 'weekday', weekday: 5 }) }, NOW).date).toBe('2026-11-05');
    expect(toParsed({ day: day({ type: 'weekday', weekday: 8, next_week: true }) }, NOW).date).toBe('2026-11-15');
  });
  it('dd/mm hợp lệ và không hợp lệ (31/11)', () => {
    expect(toParsed({ day: day({ type: 'date', day: 20, month: 11 }) }, NOW).date).toBe('2026-11-20');
    expect(toParsed({ day: day({ type: 'date', day: 31, month: 11 }) }, NOW).date).toBeNull();
  });
  it('chỉ có giờ bắt đầu: + thời lượng, không có thì + 2 giờ; end ≤ start bị bỏ', () => {
    expect(toParsed({ start: '14:00', duration_min: 90 }, NOW)).toMatchObject({ start: '14:00', end: '15:30' });
    expect(toParsed({ start: '9:00' }, NOW)).toMatchObject({ start: '09:00', end: '11:00' });
    expect(toParsed({ start: '10:00', end: '09:00' }, NOW)).toMatchObject({ start: '10:00', end: '12:00' });
  });
  it('trường sai bị coi như không nhận ra; thiết bị lạ bị lọc', () => {
    const p = toParsed({ day: { type: 'weekday', weekday: 12 }, start: '25:00', attendees: '30', equipment: ['gpu', 'laser', 'gpu'] }, NOW);
    expect(p).toEqual({ date: null, start: null, end: null, attendees: null, equipment: ['gpu'] });
  });
  it('extractJson bỏ được ```json bao ngoài; không có JSON thì ném lỗi', () => {
    expect(extractJson('```json\n{"attendees":3}\n```')).toEqual({ attendees: 3 });
    expect(() => extractJson('xin lỗi')).toThrow();
  });
});

describe('A-28 parseSmart', () => {
  const fakeFetch = (content, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => ({ choices: [{ message: { content } }] }) });
  const llmJson = JSON.stringify({ day: day({ type: 'tomorrow' }), start: '08:00', end: '10:00', attendees: 30, equipment: ['projector'] });

  it('LLM trả JSON đúng → source llm, có gợi ý phòng', async () => {
    const llmParse = makeLlmParser({ url: 'http://x/v1', model: 'm', timeoutMs: 1000 }, fakeFetch(llmJson));
    const { nlpService } = makeServices(makeTestDb(NOW), { llmParse });
    const r = await nlpService.parseSmart('câu bất kỳ', NOW);
    expect(r.source).toBe('llm');
    expect(r.parsed).toEqual({ date: '2026-11-04', start: '08:00', end: '10:00', attendees: 30, equipment: ['projector'] });
    expect(r.suggestions.length).toBeGreaterThan(0);
  });
  it('LLM lỗi HTTP hoặc trả chữ thường → regex, báo lỗi qua onLlmError', async () => {
    for (const f of [fakeFetch('', false), fakeFetch('không hiểu')]) {
      const errors = [];
      const llmParse = makeLlmParser({ url: 'http://x/v1', model: 'm', timeoutMs: 1000 }, f);
      const { nlpService } = makeServices(makeTestDb(NOW), { llmParse, onLlmError: (e) => errors.push(e) });
      const r = await nlpService.parseSmart('Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu', NOW);
      expect(r.source).toBe('regex');
      expect(r.parsed.date).toBe('2026-11-12');
      expect(errors).toHaveLength(1);
    }
  });
  it('API không bật LLM → source regex', async () => {
    const app = createApp(makeTestDb());
    const login = await request(app).post('/api/auth/login').send({ username: 'sv.an', password: pw('sv.an') });
    const res = await request(app).post('/api/nlp/parse').set({ Authorization: `Bearer ${login.body.token}` }).send({ text: 'ngày mai 30 người' });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('regex');
  });
});
