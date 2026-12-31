// Cấu hình tập trung (NFR-04): đổi quy tắc giờ/thời lượng tại đây khi BTC thay yêu cầu.

export const config = {
  port: Number(process.env.PORT) || 3001,
  session: { idleMs: 30 * 60_000, absoluteMs: 12 * 60 * 60_000 },
  booking: {
    openMin: 7 * 60, // BR-01: 07:00
    closeMin: 21 * 60, // BR-01: 21:00
    stepMin: 30, // BR-01: bước 30 phút
    minDurationMin: 30, // BR-01
    maxDurationMin: 180, // BR-01: 3 giờ (A-20)
    maxDaysAhead: 30, // BR-02
    dailyLimit: 5, // BR-14: tối đa 5 yêu cầu PENDING/APPROVED mỗi người mỗi ngày
    maxAttendees: 200, // A-08
  },
  stats: { maxRangeDays: 90, defaultRangeDays: 30 }, // A-19
  // A-28: LLM cho FR-07. Không đặt LABMATE_LLM_URL thì chỉ dùng regex.
  llm: {
    url: process.env.LABMATE_LLM_URL || null, // ví dụ http://127.0.0.1:8001/v1
    model: process.env.LABMATE_LLM_MODEL || 'labmate-qwen',
    apiKey: process.env.LABMATE_LLM_TOKEN || '',
    timeoutMs: Number(process.env.LABMATE_LLM_TIMEOUT_MS) || 20000,
  },
};

// A-16: tập thiết bị cố định
export const EQUIPMENT = {
  projector: 'Máy chiếu',
  pc: 'Máy tính',
  gpu: 'GPU',
  iot_kit: 'Bộ IoT',
  tv: 'Tivi',
  whiteboard: 'Bảng trắng',
};

export const ROLES = { STUDENT: 'STUDENT', LECTURER: 'LECTURER', MANAGER: 'MANAGER' };
export const STATUS = { PENDING: 'PENDING', APPROVED: 'APPROVED', REJECTED: 'REJECTED', CANCELLED: 'CANCELLED' };
