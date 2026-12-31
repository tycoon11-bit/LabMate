// FR-07: phân tích câu tự nhiên tiếng Việt bằng regex, chạy offline (A-17)
import { addDays, toDateStr } from '../utils/time.js';

const pad = (n) => String(n).padStart(2, '0');

// Bỏ dấu để so khớp: "Thứ 5 tuần sau" → "thu 5 tuan sau"
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

const WEEKDAY = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 };

function parseDate(t, now) {
  if (/\bhom nay\b/.test(t)) return toDateStr(now);
  if (/\bngay kia\b/.test(t)) return toDateStr(addDays(now, 2));
  if (/\b(ngay )?mai\b/.test(t)) return toDateStr(addDays(now, 1));

  const wd = t.match(/\b(?:thu ([2-7]|hai|ba|tu|nam|sau|bay)\b|(chu nhat|cn)\b)/);
  if (wd) {
    const target = wd[2] ? 0 : WEEKDAY[wd[1]]; // getDay: CN=0, T2=1..T7=6
    const today = now.getDay();
    if (/\btuan (sau|toi)\b/.test(t)) {
      const monday = addDays(now, -((today + 6) % 7)); // tuần bắt đầu Thứ 2
      return toDateStr(addDays(monday, 7 + ((target + 6) % 7)));
    }
    return toDateStr(addDays(now, (target - today + 7) % 7)); // lần gần nhất từ hôm nay
  }

  const dm = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (dm) {
    const d = new Date(Number(dm[3] || now.getFullYear()), Number(dm[2]) - 1, Number(dm[1]));
    if (d.getDate() === Number(dm[1])) return toDateStr(d);
  }
  return null;
}

// Phút phải viết liền sau giờ ("8h30", "8:30"), tránh "2h 10 người" thành 14:10
const HOUR = '(\\d{1,2})(?:h|g|:|\\s*gio)(\\d{2})?';
const RANGE = new RegExp(`${HOUR}\\s*(?:-|–|den|toi)\\s*(\\d{1,2})(?:h|g|:|\\s*gio)?(\\d{2})?`);
const SINGLE = new RegExp(HOUR);
const toHHmm = (h, m) => `${pad(h)}:${pad(m || 0)}`;

function parseTime(t) {
  const range = t.match(RANGE);
  const m = range || t.match(SINGLE);
  if (!m) return { start: null, end: null };
  const before = t.slice(0, m.index);
  const pm = /(chieu|toi)\s*(luc\s*)?$/.test(before); // "chiều 2h" → 14:00
  let sh = Number(m[1]);
  const sm = Number(m[2] || 0);
  if (pm && sh < 12) sh += 12;
  if (sh > 23 || sm > 59) return { start: null, end: null };
  if (!range) {
    return { start: toHHmm(sh, sm), end: sh + 2 <= 23 ? toHHmm(sh + 2, sm) : null }; // mặc định 2 giờ
  }
  let eh = Number(m[3]);
  const em = Number(m[4] || 0);
  if (eh < sh && eh + 12 <= 23) eh += 12; // "chiều 2h-4h"
  if (eh > 23 || em > 59) return { start: toHHmm(sh, sm), end: null };
  return { start: toHHmm(sh, sm), end: toHHmm(eh, em) };
}

function parseAttendees(t) {
  const m = t.match(/(\d{1,3})\s*(nguoi|sv|sinh vien|ban|hoc vien)\b/);
  return m ? Number(m[1]) : null;
}

const EQUIPMENT_RULES = [
  ['projector', /may chieu|projector/],
  ['pc', /may tinh|\bpc\b/],
  ['gpu', /\bgpu\b/],
  ['iot_kit', /\biot\b/],
  ['tv', /\btivi\b|\btv\b/],
  ['whiteboard', /bang trang|whiteboard/],
];

export function regexParse(text, now) {
  const raw = text.toLowerCase();
  const t = normalize(text);
  const { start, end } = parseTime(t);
  const equipment = EQUIPMENT_RULES.filter(([, re]) => re.test(t)).map(([code]) => code);
  // "bảng" có dấu hỏi = bảng trắng; "bằng" (dấu huyền) thì không
  if (!equipment.includes('whiteboard') && /bảng/.test(raw)) equipment.push('whiteboard');
  return { date: parseDate(t, now), start, end, attendees: parseAttendees(t), equipment };
}

// llmParse (A-28) là tùy chọn: (text, now) => Promise<parsed>. Không có hoặc lỗi thì dùng regex.
export const makeNlpService = ({ suggestService, llmParse = null, onLlmError = () => {} }) => {
  const finish = (parsed, now) => {
    const missing = ['date', 'start', 'end', 'attendees'].filter((k) => parsed[k] == null);
    // Đủ trường thì gợi ý phòng (FR-06); lỗi BR-01/BR-02 trả về như FR-06
    const suggestions = missing.length ? [] : suggestService.suggest(parsed, now).rooms;
    return { parsed, missing, suggestions };
  };
  return {
    parse: (text, now = new Date()) => finish(regexParse(text, now), now),
    parseSmart: async (text, now = new Date()) => {
      if (llmParse) {
        try {
          return { ...finish(await llmParse(text, now), now), source: 'llm' };
        } catch (e) {
          onLlmError(e);
        }
      }
      return { ...finish(regexParse(text, now), now), source: 'regex' };
    },
  };
};
