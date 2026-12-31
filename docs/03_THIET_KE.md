# 03 – Thiết kế hệ thống

> Tài liệu này lưu thiết kế ban đầu. [Hồ sơ thiết kế sau Sprint 1](design/README.md) tách [schema đang chạy](design/diagrams/04-erd-current.svg) và [schema V2 đề xuất](design/DATABASE.md).

[BRIEF.md](hackathon/BRIEF.md) không có ràng buộc công nghệ → dùng **stack mặc định**, monolith, chạy Windows/CMD.

## Bước 4 – Kiến trúc
| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Frontend | React + Vite (JS) + **Ant Design** + dayjs | Có sẵn Table, Form, DatePicker, TimePicker, Tag, Modal; không cần router (chuyển màn bằng Menu) |
| Backend | Node.js + Express | Đơn giản, 1 process |
| CSDL | SQLite + better-sqlite3 | API đồng bộ, transaction dễ (BR-06), file đơn |
| Kiểu API | REST JSON, tiền tố `/api`, Vite proxy `/api` → `:3001` | Không cần CORS |
| Xác thực | Token ngẫu nhiên (`crypto.randomUUID`) lưu bảng `sessions`, gửi header `Authorization: Bearer`; mật khẩu băm `crypto.scrypt` (built-in) | Không thêm thư viện native, đủ cho 3 vai trò |
| Đồng hồ | Service nhận `now` (mặc định `new Date()`) | Unit test BR-02, BR-12 không phụ thuộc giờ thật |
| Test | Vitest + supertest, DB `:memory:` | Nhanh, không đụng DB thật |
| Hạ tầng | Chạy local: `start.bat` (2 cửa sổ: server, client) | Không deploy |

```mermaid
flowchart LR
  UI[React + AntD] -->|/api proxy| R[Express routes + kiểm tra input]
  R --> MW[Middleware auth / lỗi]
  R --> S1[bookingService - BR-01..12]
  R --> S2[suggest / nlp / stats service]
  R --> S0[authService]
  S0 & S1 & S2 --> REPO[Repositories - SQL tham số]
  REPO --> DB[(SQLite labmate.db)]
```

**Luồng demo chính (kịch bản bước 2):**
```mermaid
sequenceDiagram
  actor B as SV B
  participant UI as Giao diện
  participant API as POST /api/bookings
  participant SV as bookingService
  participant DB as SQLite
  B->>UI: Chọn P1, 09:00-11:00, gửi
  UI->>API: {roomId, date, start, end, attendees, purpose}
  API->>SV: createBooking(user, input, now)
  SV->>DB: Tìm APPROVED cùng phòng/ngày giao khung giờ
  DB-->>SV: Booking A 08:00-10:00
  SV-->>API: lỗi BOOKING_CONFLICT (BR-04)
  API-->>UI: 409 {error:{code, message}}
  UI-->>B: "Trùng lịch đã duyệt 08:00-10:00"
```

## Bước 5 – CSDL
Giờ lưu dạng **số phút từ 0h** (`start_min`, `end_min`) để so sánh trùng và kiểm tra bước 30 phút đơn giản; API dùng chuỗi `"HH:mm"`, ngày dùng `"YYYY-MM-DD"` (giờ địa phương).

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : "đặt"
  USERS ||--o{ BOOKINGS : "duyệt (decided_by)"
  ROOMS ||--o{ BOOKINGS : "có"
  USERS ||--o{ SESSIONS : "có"
  USERS { int id PK; text username UK; text password_hash; text full_name; text role }
  ROOMS { int id PK; text code UK; text name; int capacity; text equipment }
  BOOKINGS { int id PK; int room_id FK; int user_id FK; text date; int start_min; int end_min; int attendees; text purpose; text status; text reason; text created_at; int decided_by FK; text decided_at }
  SESSIONS { text token PK; int user_id FK; text created_at }
```

| Bảng | Ràng buộc (BR) |
|---|---|
| users | `role CHECK IN ('STUDENT','LECTURER','MANAGER')`; `username UNIQUE` |
| rooms | `capacity CHECK > 0` (BR-03); `equipment` = JSON mảng mã thiết bị: `projector, pc, gpu, iot_kit, tv, whiteboard` |
| bookings | `status CHECK IN ('PENDING','APPROVED','REJECTED','CANCELLED')`; `CHECK(start_min < end_min)`; `CHECK(attendees > 0)`; FK tới rooms/users; INDEX `(room_id, date, status)`. Các BR còn lại kiểm ở service (SQLite không có ràng buộc chống chồng khoảng). |
| sessions | FK user_id, xóa khi logout |

**Seed (`npm run seed`, idempotent: xóa hết rồi nạp lại trong 1 transaction; ngày tính tương đối theo hôm nay):**
- **Phòng:** P1 Lab Mạng máy tính (40, projector+pc) · P2 Lab Lập trình (50, projector+pc) · P3 Lab AI (30, pc+gpu+projector) · P4 Lab IoT (25, iot_kit+tv) · P5 Phòng thảo luận (12, tv+whiteboard).
- **Tài khoản** (mật khẩu chung `123456`): `sv.an` Nguyễn Văn An (SV A) · `sv.binh` Trần Thị Bình (SV B) · `gv.minh` TS. Lê Văn Minh (GV) · `ql.lan` Phạm Thị Lan (QL).
- **Đặt phòng:**
  - **Ngày mai P1 08:00-11:00 để trống** cho kịch bản demo.
  - Khoảng 10 lịch APPROVED/PENDING trong 7 ngày tới, có mục đích thực tế (VD: "Thực hành Mạng máy tính – lớp 22CT1", "Seminar CLB AI").
  - 1 cặp PENDING trùng giờ, P3 ngày mai: GV 13:00-15:00 và SV 13:30-15:00, để demo BR-08/BR-09.
  - 1 REJECTED có lý do, 1 CANCELLED.
  - Khoảng 40 lịch APPROVED trong 30 ngày đã qua để FR-08 có số liệu.

## Bước 6 – Module
| Module (server) | Việc | Gọi bởi / gọi tới |
|---|---|---|
| `config` | Cổng 3001, đường dẫn DB, giờ mở cửa 07-21, bước 30', min 30', max 240', đặt trước tối đa 30 ngày | mọi module (đổi nhanh khi BTC thay yêu cầu) |
| `auth` | login/logout/me, middleware `requireAuth`, `requireRole` (BR-10, BR-11) | routes → `authService` → `userRepo`, `sessionRepo` |
| `rooms` | Danh sách phòng + lịch theo ngày (FR-02) | `GET /api/rooms?date=` → `roomService.getSchedule` → `roomRepo`, `bookingRepo` |
| `bookings` | Tạo, hủy, danh sách của tôi, chờ duyệt, duyệt, từ chối (FR-03/04/05, BR-01..09, 12) | `bookingService.create/cancel/approve/reject/listMine/listPending` → `bookingRepo` (transaction) |
| `suggest` | Phòng trống đủ sĩ số + thiết bị trong khung giờ (FR-06) | `GET /api/suggestions` → dùng lại `bookingService.hasApprovedConflict` |
| `nlp` | Tách câu tiếng Việt → {date, start, end, attendees, equipment} bằng regex (FR-07) | `POST /api/nlp/parse` → trả kết quả phân tích + gợi ý phòng |
| `stats` | Tỷ lệ sử dụng = giờ APPROVED / giờ mở cửa theo phòng (FR-08) | `GET /api/stats/utilization?from&to` |
| `errors` | `AppError(code, http, message)` → `{error:{code,message}}` | middleware cuối |

**Frontend:** `api.js` (fetch + token) · `LoginPage` · `SchedulePage` (FR-02 + form đặt FR-03) · `MyBookingsPage` (FR-04 xem trạng thái, FR-05) · `ApprovalPage` (FR-04) · `SmartBookingBox` (FR-06/07) · `StatsPage` (FR-08).

```
/                       start.bat  test.bat  README.md
server/  package.json   (scripts: start, seed, test)
  src/ config.js app.js index.js
       db/ connection.js schema.sql seed.js
       repositories/ userRepo.js roomRepo.js bookingRepo.js sessionRepo.js
       services/ authService.js roomService.js bookingService.js suggestService.js nlpService.js statsService.js
       routes/ auth.js rooms.js bookings.js suggestions.js nlp.js stats.js
       middleware/ auth.js errors.js
  tests/ bookingService.test.js nlpService.test.js demoFlow.int.test.js
client/  package.json vite.config.js index.html
  src/ main.jsx App.jsx api.js pages/*.jsx components/SmartBookingBox.jsx
```

## Hướng phát triển (không làm)
Thông báo realtime (WebSocket/email), đặt lặp theo tuần, SSO trường, Postgres khi nhiều khoa dùng chung.

## Rủi ro lớn nhất & cách né
| Rủi ro | Cách né |
|---|---|
| **better-sqlite3 không cài được trên Windows** (thiếu bản dựng sẵn cho Node quá mới → node-gyp lỗi) | Kiểm tra `node -v` và `npm i better-sqlite3` **ngay phút đầu GĐ5**. Nếu lỗi thì chuyển sang `node:sqlite` built-in (Node ≥ 22.5), API gần giống, repositories cô lập nên chỉ phải sửa `connection.js` |
| Demo hỏng vì ngày (đặt vào quá khứ bị BR-02 chặn) | Seed theo ngày tương đối, demo trên "ngày mai"; chạy lại seed trước khi demo |
| Hết giờ vì wow | Wow chỉ làm sau khi luồng demo chạy end-to-end; NLP regex giới hạn ~5 mẫu câu, có test |
| Yêu cầu bất ngờ của BTC | Quy tắc gom ở `config.js` + `bookingService`, có unit test để sửa nhanh mà không vỡ |
