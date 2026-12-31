# LabMate – Tài liệu hệ thống

> Xem [hồ sơ thiết kế sau Sprint 1](design/README.md) để đối chiếu phiên bản hiện tại và đề xuất V2.

Hệ thống đặt phòng lab không trùng lịch cho Khoa CNTT. Tài liệu này mô tả đúng những gì đã có trong mã nguồn (server/, client/) tính đến ngày 03/11/2026. Chi tiết từng API (input, mã lỗi, acceptance criteria) xem trong `SYSTEM_SPECIFICATION.md`.

---

## 1. Đặc tả bài toán

| | Nội dung |
|---|---|
| **Bối cảnh** | Khoa CNTT có 5 phòng lab khác nhau về sức chứa và thiết bị. Sinh viên và giảng viên đặt phòng qua nhóm Zalo. |
| **Người gặp vấn đề** | **Sinh viên** đặt phòng cho nhóm học tập, CLB. **Giảng viên** đặt cho buổi dạy hoặc thực hành. **Quản lý lab** duyệt và điều phối. |
| **Vấn đề gốc** | Không có một nguồn lịch duy nhất và không có quy tắc kiểm tra trùng lịch tự động. Zalo không có trạng thái chờ/duyệt/từ chối, nên dẫn tới đặt trùng, không biết phòng nào trống, không có số liệu. |
| **Giá trị** | Số buổi trùng lịch về 0. Quản lý không phải dò tay. Người đặt biết ngay kết quả và lý do. Có lịch sử để thống kê. |

**Problem statement:** Khoa CNTT cần một hệ thống đặt phòng lab tập trung, có quy trình duyệt và **tự động chặn trùng lịch**, thay cho việc đặt phòng qua nhóm Zalo.

**Tác nhân**

| Tác nhân | Mô tả |
|---|---|
| Sinh viên (SV) | Xem lịch, gửi, hủy yêu cầu; theo dõi kết quả |
| Giảng viên (GV) | Như sinh viên, nhưng được **ưu tiên** khi trùng giờ với sinh viên |
| Quản lý lab (QL) | Duyệt/từ chối yêu cầu, xem lịch sử xử lý; không tự đặt phòng |

---

## 2. Danh sách chức năng

| Mã | Chức năng | Ai dùng | API | Trạng thái |
|---|---|---|---|---|
| FR-01 | Đăng nhập theo vai trò, đăng xuất, khôi phục phiên | Tất cả | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Đã làm |
| FR-02 | Xem 5 phòng và lịch theo ngày (dòng thời gian 07:00-21:00) | Tất cả | `GET /api/rooms?date=` | Đã làm |
| FR-03 | Gửi yêu cầu đặt phòng; chặn ngay nếu trùng lịch đã duyệt | SV, GV | `POST /api/bookings` | Đã làm |
| FR-04 | Duyệt / từ chối kèm lý do; người đặt thấy kết quả | QL; SV, GV xem | `GET /api/bookings/pending`, `POST /api/bookings/:id/approve`, `POST /api/bookings/:id/reject`, `GET /api/bookings/mine` | Đã làm |
| FR-05 | Hủy yêu cầu trước giờ bắt đầu | SV, GV | `POST /api/bookings/:id/cancel` | Đã làm |
| FR-06 | Gợi ý phòng trống theo sĩ số và thiết bị | SV, GV | `GET /api/suggestions` | Đã làm |
| FR-07 | **Đặt phòng bằng câu tự nhiên** (ví dụ "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu"), chạy offline | SV, GV | `POST /api/nlp/parse` | Đã làm (tính năng nổi bật) |
| FR-08 | Thống kê tỷ lệ sử dụng phòng | QL | `GET /api/stats/utilization` | **Chưa làm** (API trả 501, menu ẩn) |
| FR-09 | Ưu tiên GV khi trùng giờ với SV | Hệ thống | (gộp trong FR-04) | Đã làm |
| FR-10 | Lịch sử xử lý: mọi yêu cầu đã duyệt/từ chối/hủy, lọc và tìm kiếm | QL | `GET /api/bookings/history?status=` | Đã làm |
| FR-11 | Đăng nhập bằng email, bắt đổi mật khẩu lần đầu, trang Cài đặt | SV, GV | `POST /api/auth/change-password` | Đã làm |

**Tính năng hỗ trợ trên giao diện**
- QL nhận **thông báo góc phải trên kèm âm báo** khi có yêu cầu mới; danh sách chờ tự làm mới mỗi 5 giây.
- SV, GV nhận thông báo khi yêu cầu được duyệt hoặc bị từ chối; "Yêu cầu của tôi" tự làm mới mỗi 10 giây.

---

## 3. Quy tắc nghiệp vụ

| Mã | Quy tắc | Con số |
|---|---|---|
| BR-01 | Khung giờ hợp lệ: bắt đầu < kết thúc, trong giờ mở cửa, theo bước 30 phút | 07:00-21:00; mỗi lần từ 30 phút đến **3 giờ** |
| BR-02 | Không đặt vào quá khứ, không đặt quá xa | Đặt trước tối đa 30 ngày |
| BR-03 | Sĩ số không vượt sức chứa phòng | 1 ≤ sĩ số ≤ sức chứa |
| BR-04 | **Chặn ngay khi gửi** nếu trùng một lịch đã duyệt cùng phòng. Hai khung chỉ chạm biên (10:00 nối 10:00) không tính là trùng | – |
| BR-05 | Trùng với yêu cầu đang chờ thì vẫn cho gửi, có cảnh báo | – |
| BR-06 | Chỉ QL được duyệt, chỉ duyệt yêu cầu đang chờ; khi duyệt thì kiểm tra lại trùng lịch trong 1 transaction | – |
| BR-07 | Từ chối bắt buộc có lý do | 5-200 ký tự |
| BR-08 | Danh sách chờ: mới gửi lên đầu | Tự làm mới 5 giây |
| BR-09 | Duyệt X thì mọi yêu cầu đang chờ trùng giờ với X tự bị từ chối | Lý do "Ưu tiên lịch giảng dạy" nếu X của GV và yêu cầu bị ảnh hưởng của SV, còn lại "Trùng lịch đã duyệt" |
| BR-10 | Đăng nhập sai thì báo chung, không nói sai ở trường nào | – |
| BR-11 | Người đặt chỉ xem/hủy yêu cầu của mình; QL không tự đặt phòng | – |
| BR-12 | Chỉ hủy được yêu cầu đang chờ hoặc đã duyệt, và phải trước giờ bắt đầu | – |
| BR-13 | Một người không giữ 2 phòng trùng giờ trong cùng ngày (kể cả khác phòng) | Áp dụng SV và GV |
| BR-14 | Mỗi người tối đa 5 yêu cầu đang chờ + đã duyệt mỗi ngày | 5 yêu cầu/ngày |

Tất cả quy tắc nằm trong `server/src/services/bookingService.js`. Các con số đổi được ở `server/src/config.js`.

---

## 4. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách đáp ứng trong mã nguồn |
|---|---|---|
| NFR-01 Tin cậy | Kiểm tra trùng lịch phải đúng kể cả khi 2 người gửi cùng lúc | Kiểm tra và ghi trong cùng **1 transaction `IMMEDIATE`** (better-sqlite3) |
| NFR-02 Bảo mật | Phân quyền theo vai trò; không lộ mật khẩu | Middleware `requireAuth` / `requireRole`; mật khẩu băm **scrypt** + `timingSafeEqual`; response không có `password_hash`; SQL dùng tham số; bắt đổi mật khẩu lần đầu (server chặn API bằng 403) |
| NFR-03 Hiệu năng | Phản hồi < 500 ms với dữ liệu demo | SQLite cục bộ, có index `(room_id, date, status)` |
| NFR-04 Dễ thay đổi | Đáp ứng nhanh yêu cầu bất ngờ của BTC | Quy tắc gom ở `config.js` + `bookingService.js`, có unit test cho từng BR |
| NFR-05 Dễ chạy | Chạy bằng 1 lệnh trên Windows/CMD | `start.bat` (cài thư viện, seed, mở API + Web), `reset.bat`, `test.bat` |
| NFR-06 Dễ dùng | Thông báo lỗi tiếng Việt, dễ hiểu | Lỗi thống nhất `{"error":{"code","message"}}`; có trạng thái đang tải / rỗng / lỗi ở mọi màn hình |
| – | Mở rộng tải, sao lưu, JWT/OAuth, realtime WebSocket | **Bỏ qua** trong phạm vi hackathon |

---

## 5. Use case chính

```mermaid
flowchart LR
  SV[Sinh viên]
  GV[Giảng viên]
  QL[Quản lý lab]
  UC1([Đăng nhập bằng email / đổi mật khẩu])
  UC2([Xem phòng & lịch theo ngày])
  UC3([Gửi yêu cầu đặt phòng])
  UC4([Đặt nhanh bằng câu tự nhiên + gợi ý phòng])
  UC5([Xem & hủy yêu cầu của tôi])
  UC6([Duyệt / từ chối kèm lý do])
  UC7([Nhận thông báo yêu cầu mới])
  UC8([Xem lịch sử xử lý])
  SV --> UC1 & UC2 & UC3 & UC4 & UC5
  GV --> UC1 & UC2 & UC3 & UC4 & UC5
  QL --> UC1 & UC2 & UC6 & UC7 & UC8
```

**Luồng chính: gửi yêu cầu (FR-03)**

```mermaid
flowchart TD
  A([Chọn phòng, ngày, giờ, sĩ số, mục đích]) --> B{Giờ hợp lệ? BR-01, BR-02}
  B -- Không --> X1[Báo lỗi giờ]
  B -- Có --> C{Sĩ số ≤ sức chứa? BR-03}
  C -- Không --> X2[Báo vượt sức chứa]
  C -- Có --> D{Trùng lịch đã duyệt? BR-04}
  D -- Có --> X3[409: Phòng đã được duyệt khung này]
  D -- Không --> E{Mình đã có phòng cùng giờ? BR-13 / Đủ 5 yêu cầu/ngày? BR-14}
  E -- Có --> X4[409: Báo vi phạm giới hạn]
  E -- Không --> F([Lưu: CHỜ DUYỆT → QL nhận thông báo])
```

---

## 6. Sơ đồ trạng thái

**Yêu cầu đặt phòng (bảng `bookings.status`)**

```mermaid
stateDiagram-v2
  [*] --> PENDING: Gửi hợp lệ (qua BR-01..04, BR-13, BR-14)
  PENDING --> APPROVED: QL duyệt (BR-06)
  PENDING --> REJECTED: QL từ chối kèm lý do (BR-07)
  PENDING --> REJECTED: Tự động khi yêu cầu trùng giờ được duyệt (BR-09)
  PENDING --> CANCELLED: Người đặt hủy (BR-12)
  APPROVED --> CANCELLED: Người đặt hủy trước giờ bắt đầu (BR-12)
  APPROVED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
```

- Yêu cầu bị chặn ngay lúc gửi thì **không được lưu**, chỉ trả lỗi.
- REJECTED và CANCELLED là trạng thái cuối, không mở lại.
- Chỉ PENDING và APPROVED được tính khi kiểm tra trùng (BR-04, BR-13) và giới hạn ngày (BR-14).

**Tài khoản (cột `users.must_change_password`)**

```mermaid
stateDiagram-v2
  [*] --> CanDoiMatKhau: Seed tài khoản SV/GV (must_change_password = 1)
  [*] --> HoatDong: Seed tài khoản QL (= 0)
  CanDoiMatKhau --> HoatDong: Đổi mật khẩu thành công (FR-11)
  HoatDong --> HoatDong: Đổi mật khẩu trong Cài đặt
  note right of CanDoiMatKhau: Mọi API nghiệp vụ trả 403 PASSWORD_CHANGE_REQUIRED
```

---

## 7. Kiến trúc

Monolith gồm 2 tiến trình chạy cục bộ: API (Express, cổng 3001) và Web (Vite, cổng 5173). Vite chuyển tiếp `/api` sang API nên không cần CORS.

```mermaid
flowchart LR
  UI[React + Ant Design<br/>client/src] -->|/api qua Vite proxy| R[Express routes<br/>kiểm tra input]
  R --> MW[Middleware<br/>auth, vai trò, lỗi]
  R --> S1[bookingService<br/>BR-01..14]
  R --> S2[suggest / nlp / room<br/>service]
  R --> S0[authService<br/>đăng nhập, đổi mật khẩu]
  S0 & S1 & S2 --> REPO[Repositories<br/>SQL có tham số]
  REPO --> DB[(SQLite<br/>server/data/labmate.db)]
```

**Luồng demo chính: sinh viên B đặt trùng giờ bị chặn**

```mermaid
sequenceDiagram
  actor B as SV B
  participant UI as Giao diện
  participant API as POST /api/bookings
  participant SV as bookingService
  participant DB as SQLite
  B->>UI: Chọn P1, 09:00-11:00, Gửi
  UI->>API: {roomId, date, start, end, attendees, purpose}
  API->>SV: create(user, input, now)
  SV->>DB: Tìm APPROVED cùng phòng, giao khung giờ (trong transaction)
  DB-->>SV: Lịch của A 08:00-10:00
  SV-->>API: AppError BOOKING_CONFLICT
  API-->>UI: 409 {"error":{"code","message"}}
  UI-->>B: "Phòng P1 đã được duyệt 08:00-10:00 ngày 04/11..."
```

---

## 8. Lý do chọn công nghệ

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Frontend | React 19 + Vite 8 (JavaScript) | Khởi động nhanh, hot reload, build gọn |
| UI kit | Ant Design 6 + dayjs | Có sẵn Table, Form, DatePicker, Modal, thông báo; chỉ chỉnh theme (màu, bo góc, font), không viết CSS từ đầu |
| Backend | Node.js 24 + Express 5 | Một ngôn ngữ cho cả 2 phía; Express 5 tự bắt lỗi trong handler |
| CSDL | SQLite + better-sqlite3 | Một file, không cần cài server; API đồng bộ; transaction `IMMEDIATE` đủ để chống đặt trùng khi gửi đồng thời |
| Xác thực | Token ngẫu nhiên (UUID) lưu bảng `sessions` + scrypt có sẵn trong Node | Không cần thêm thư viện native; đăng xuất là xóa phiên ngay |
| Đặt phòng bằng câu tự nhiên | Regex tiếng Việt (bỏ dấu khi so khớp) | Chạy offline, không cần API key, kết quả ổn định khi demo |
| Kiểm thử | Vitest + supertest, DB `:memory:` | Nhanh (~7 giây cho toàn bộ), không đụng DB thật |
| Hạ tầng | `start.bat` / `reset.bat` / `test.bat` cho CMD | Ràng buộc: chạy trên Windows/CMD bằng 1 lệnh |

**Không dùng** microservices, message queue, cache hay JWT/OAuth, vì đề không yêu cầu và sẽ làm demo kém ổn định.

---

## 9. ERD cơ sở dữ liệu

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : "đặt (user_id)"
  USERS ||--o{ BOOKINGS : "quyết định (decided_by)"
  ROOMS ||--o{ BOOKINGS : "có"
  USERS ||--o{ SESSIONS : "có"
  USERS {
    int id PK
    text username UK
    text password_hash "scrypt salt:hash"
    text full_name
    text role "STUDENT | LECTURER | MANAGER"
    text email UK "đăng nhập (FR-11)"
    int must_change_password "1 = phải đổi lần đầu"
  }
  ROOMS {
    int id PK
    text code UK "P1..P5"
    text name
    int capacity "CHECK > 0"
    text equipment "JSON: projector, pc, gpu, iot_kit, tv, whiteboard"
  }
  BOOKINGS {
    int id PK
    int room_id FK
    int user_id FK
    text date "YYYY-MM-DD"
    int start_min "phút từ 0h"
    int end_min "CHECK start_min < end_min"
    int attendees "CHECK > 0"
    text purpose
    text status "PENDING | APPROVED | REJECTED | CANCELLED"
    text reason "lý do từ chối"
    text created_at
    int decided_by FK "QL đã xử lý"
    text decided_at
  }
  SESSIONS {
    text token PK "UUID"
    int user_id FK
    text created_at
  }
```

- Giờ lưu dạng **số phút từ 0h** để so sánh trùng và kiểm tra bước 30 phút đơn giản. API trả ra dạng `HH:mm`.
- Index `(room_id, date, status)` phục vụ kiểm tra trùng lịch.
- SQLite không có ràng buộc chống chồng khoảng thời gian, nên BR-04 và BR-13 được kiểm tra ở service, bên trong transaction.

**Dữ liệu mẫu (`npm run seed`):**
- 7 tài khoản: 3 SV, 3 GV, 1 QL.
- 5 phòng: P1 Lab Mạng (40 chỗ), P2 Lab Lập trình (50), P3 Lab AI (30), P4 Lab IoT (25), P5 Phòng thảo luận (12).
- 71 lượt đặt: khoảng 15 lượt trong 7 ngày tới và khoảng 55 lượt trong 30 ngày đã qua.
- Ngày tính tương đối theo hôm nay; ngày mai P1 08:00-11:00 để trống cho kịch bản demo.

---

## 10. Danh sách module

**Server (`server/src/`)**

| Module | Trách nhiệm | FR |
|---|---|---|
| `config.js` | Cổng, đường dẫn DB, giờ mở cửa, bước 30', thời lượng tối đa, giới hạn 5/ngày, danh mục thiết bị | Tất cả |
| `app.js` | Ghép repositories → services → routes (`createApp(db)`, `makeServices(db)`) | – |
| `middleware/auth.js` | `requireAuth` (chặn khi phải đổi mật khẩu), `requireSession`, `requireRole` | FR-01, FR-11 |
| `middleware/errors.js` | `AppError` → `{"error":{"code","message"}}` | – |
| `routes/validate.js` | Kiểm tra định dạng input dùng chung | – |
| `services/authService.js` | Đăng nhập (username/email), phiên, đổi mật khẩu | FR-01, FR-11 |
| `services/roomService.js` | Lịch 5 phòng theo ngày | FR-02 |
| `services/bookingService.js` | Toàn bộ BR: tạo, duyệt, từ chối, hủy, danh sách, lịch sử; `checkSlot` dùng chung | FR-03..05, 09, 10 |
| `services/suggestService.js` | Lọc phòng trống đủ sĩ số và thiết bị, xếp vừa nhất trước | FR-06 |
| `services/nlpService.js` | Phân tích câu tiếng Việt → ngày, giờ, sĩ số, thiết bị | FR-07 |
| `services/statsService.js` | Thống kê (khung, chưa làm) | FR-08 |
| `repositories/*Repo.js` | Truy vấn SQL cho users, sessions, rooms, bookings | – |
| `db/connection.js`, `schema.sql`, `seed.js` | Mở DB, tạo bảng, thêm cột khi DB cũ thiếu, dữ liệu mẫu | – |

**Client (`client/src/`)**

| Module | Trách nhiệm |
|---|---|
| `App.jsx` | Điều hướng theo vai trò (không dùng router), modal đặt phòng, màn bắt đổi mật khẩu |
| `api.js` | Gọi `/api` kèm token; 401 thì về màn đăng nhập; 403 `PASSWORD_CHANGE_REQUIRED` thì sang màn đổi mật khẩu |
| `usePendingWatcher.js` | QL: làm mới danh sách chờ 5 giây, thông báo + âm báo khi có yêu cầu mới |
| `pages/LoginPage`, `ForcePasswordPage`, `SettingsPage` | Đăng nhập email, đổi mật khẩu lần đầu, cài đặt tài khoản |
| `pages/SchedulePage` + `components/SmartBookingBox`, `BookingModal` | Lịch theo ngày, đặt nhanh bằng câu tự nhiên, form đặt phòng + gợi ý phòng |
| `pages/MyBookingsPage` | Lịch sử yêu cầu của SV, GV, bộ lọc trạng thái, hủy |
| `pages/ApprovalPage`, `HistoryPage` | QL duyệt / từ chối, lịch sử xử lý |
| `main.jsx`, `styles/theme.css` | Theme Ant Design và CSS giao diện tối giản |

---

## 11. Ngoài phạm vi và hạn chế hiện tại

- **Chưa làm:** FR-08 Thống kê.
- **Không làm:**
  - Đăng ký tài khoản, quên mật khẩu, đăng nhập bằng Google OAuth thật (email chỉ được dùng làm tên đăng nhập).
  - Thông báo qua email/Zalo, đặt lịch lặp lại, QL thêm/sửa phòng.
- **Cách thông báo hoạt động:** giao diện tự hỏi lại server định kỳ (5 giây với QL, 10 giây với SV, GV), không dùng WebSocket.
- **Khi chạy lại seed** (`reset.bat`, `start.bat`): dữ liệu và mật khẩu về ban đầu, mọi người bị đăng xuất.
