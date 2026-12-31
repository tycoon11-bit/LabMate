// FR-07 (A-28): đọc câu đặt phòng bằng LLM. Model chỉ mô tả câu dưới dạng JSON;
// server tự tính ngày (A-17) và kiểm tra từng trường, nên model không bao giờ phải làm toán lịch.
import { EQUIPMENT } from '../config.js';
import { addDays, toDateStr, isValidTimeStr, toMin, fromMin } from '../utils/time.js';

const WEEKDAY_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const CODES = Object.keys(EQUIPMENT);

// Ví dụ trong prompt cố ý khác câu của ai/eval/dev.jsonl và test.jsonl.
const SYSTEM = `Bạn đọc câu đặt phòng lab tiếng Việt (có thể không dấu hoặc lẫn tiếng Anh) và chỉ trả về MỘT đối tượng JSON, không giải thích.

Khuôn dạng:
{"day": {"type": "today|tomorrow|day_after|weekday|date|none", "weekday": 2-8 hoặc null, "next_week": true|false, "day": số hoặc null, "month": số hoặc null},
 "start": "HH:mm" hoặc null, "end": "HH:mm" hoặc null, "duration_min": số phút hoặc null,
 "attendees": số nguyên hoặc null, "equipment": [mã]}

Quy tắc:
- day.type: "hôm nay"/"nay"/"tối nay" = today; "mai"/"ngày mai"/"sáng mai"/"tomorrow" = tomorrow; "ngày kia" = day_after; "thứ 2".."thứ 7", "chủ nhật" = weekday; "dd/mm" = date; không nói ngày = none.
- weekday: thứ 2 = 2 ... thứ 7 = 7, chủ nhật = 8. next_week = true chỉ khi câu nói "tuần sau" hoặc "tuần tới".
- Giờ viết 24h. "chiều", "tối", "pm" cộng 12 nếu giờ < 12 (chiều 2h = 14:00, tối 7h = 19:00). "rưỡi" = :30. "trưa 12h" = 12:00.
- Chỉ có giờ bắt đầu thì end = null. Câu nói thời lượng ("1 tiếng", "90 phút") thì ghi duration_min.
- Không có giờ cụ thể (chỉ "sáng", "chiều") thì start = null, end = null.
- attendees: số người, đổi chữ thành số ("hai mươi" = 20). Không nói thì null.
- equipment chỉ gồm thiết bị CẦN: projector (máy chiếu), pc (máy tính), gpu, iot_kit (bộ IoT), tv (tivi), whiteboard (bảng, bảng trắng). Thiết bị bị phủ định ("không cần", "khỏi", "đừng") thì KHÔNG đưa vào.

Ví dụ:
Câu: "thứ 3 tuần tới 15h-17h 18 bạn cần bảng, không cần tivi"
{"day":{"type":"weekday","weekday":3,"next_week":true,"day":null,"month":null},"start":"15:00","end":"17:00","duration_min":null,"attendees":18,"equipment":["whiteboard"]}
Câu: "3/12 lúc 10 giờ, họp 2 tiếng, mười hai người"
{"day":{"type":"date","weekday":null,"next_week":false,"day":3,"month":12},"start":"10:00","end":null,"duration_min":120,"attendees":12,"equipment":[]}
Câu: "phòng nào còn trống chiều nay có máy tính"
{"day":{"type":"today","weekday":null,"next_week":false,"day":null,"month":null},"start":null,"end":null,"duration_min":null,"attendees":null,"equipment":["pc"]}`;

export function buildMessages(text, now) {
  const today = `${WEEKDAY_VI[now.getDay()]}, ${toDateStr(now)}`;
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `Hôm nay là ${today}.\nCâu: "${text}"` },
  ];
}

// Lấy đối tượng JSON đầu tiên trong câu trả lời (model đôi khi bọc trong ```json).
export function extractJson(content) {
  const s = content.indexOf('{');
  const e = content.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('LLM không trả JSON');
  return JSON.parse(content.slice(s, e + 1));
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// A-17: cùng quy tắc với regex. Thứ không kèm "tuần sau" = lần gần nhất tính cả hôm nay.
function resolveDay(day, now) {
  if (!day || typeof day !== 'object') return null;
  switch (day.type) {
    case 'today':
      return toDateStr(now);
    case 'tomorrow':
      return toDateStr(addDays(now, 1));
    case 'day_after':
      return toDateStr(addDays(now, 2));
    case 'weekday': {
      if (!isInt(day.weekday, 2, 8)) return null;
      const target = day.weekday === 8 ? 0 : day.weekday - 1; // getDay: CN=0, T2=1..T7=6
      const today = now.getDay();
      if (day.next_week === true) {
        const monday = addDays(now, -((today + 6) % 7));
        return toDateStr(addDays(monday, 7 + ((target + 6) % 7)));
      }
      return toDateStr(addDays(now, (target - today + 7) % 7));
    }
    case 'date': {
      if (!isInt(day.day, 1, 31) || !isInt(day.month, 1, 12)) return null;
      const d = new Date(now.getFullYear(), day.month - 1, day.day);
      return d.getDate() === day.day ? toDateStr(d) : null;
    }
    default:
      return null;
  }
}

const normTime = (v) => {
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const t = `${m[1].padStart(2, '0')}:${m[2]}`;
  return isValidTimeStr(t) ? t : null;
};

// Đổi JSON của model thành `parsed` như regex. Trường sai kiểu hoặc ngoài miền coi như không nhận ra.
export function toParsed(obj, now) {
  const start = normTime(obj?.start);
  let end = start ? normTime(obj?.end) : null;
  if (start && end && toMin(end) <= toMin(start)) end = null;
  if (start && !end) {
    const dur = isInt(obj?.duration_min, 1, 24 * 60) ? obj.duration_min : 120; // mặc định 2 giờ như regex
    const e = toMin(start) + dur;
    end = e < 24 * 60 ? fromMin(e) : null;
  }
  const equipment = Array.isArray(obj?.equipment)
    ? [...new Set(obj.equipment.filter((c) => CODES.includes(c)))]
    : [];
  return {
    date: resolveDay(obj?.day, now),
    start,
    end,
    attendees: isInt(obj?.attendees, 1, 999) ? obj.attendees : null,
    equipment,
  };
}

// Gọi endpoint chuẩn OpenAI (/v1/chat/completions). Trả `parsed` hoặc ném lỗi để nlpService dùng regex.
export function makeLlmParser({ url, model, apiKey, timeoutMs }, fetchImpl = fetch) {
  return async (text, now) => {
    const res = await fetchImpl(`${url.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, messages: buildMessages(text, now), max_tokens: 200, temperature: 0 }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const body = await res.json();
    return toParsed(extractJson(body.choices?.[0]?.message?.content ?? ''), now);
  };
}
