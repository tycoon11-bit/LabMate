# LabMate – Hiệu năng và xử lý đồng thời

Tài liệu trả lời 2 câu hỏi:
1. Hệ thống chịu được bao nhiêu request thì "sập"?
2. Hai người, ví dụ 2 giảng viên, cùng đặt một phòng cùng giờ thì hệ thống xử lý ra sao?

Mọi con số dưới đây là **số đo thật** ngày 03/11/2026 trên code hiện tại (commit `1d15789`), không phải ước lượng.

---

## 1. Cách đo

- Server LabMate chạy riêng ở cổng 3002 với một DB riêng đã seed, không đụng DB demo.
- Một script Node gửi request liên tục từ `c` luồng song song trong 5 giây cho mỗi mức tải. Đo số request/giây, độ trễ p50/p95/p99, lỗi 5xx và lỗi mạng.
- **Điều kiện:**
  - Một máy Windows chạy cả client đo lẫn server, nên số thật trên máy chủ riêng sẽ cao hơn.
  - Node v24, SQLite một file, khoảng vài trăm lượt đặt trong DB.

---

## 2. Kết quả đo tải

| API | Số luồng song song | Request/giây | p50 | p95 | p99 | Lỗi 5xx / lỗi mạng |
|---|---|---|---|---|---|---|
| `GET /api/health` | 100 | **19.807** | 4 ms | 13 ms | 16 ms | 0 / 0 |
| `GET /api/health` | 500 | 17.383 | 25 ms | 40 ms | 45 ms | 0 / 0 |
| `GET /api/rooms` (đọc lịch 5 phòng) | 10 | 3.265 | 3 ms | 4 ms | 10 ms | 0 / 0 |
| `GET /api/rooms` | 100 | 3.366 | 28 ms | 40 ms | 49 ms | 0 / 0 |
| `GET /api/rooms` | **500** | 3.449 | 146 ms | 173 ms | 179 ms | 0 / 0 |
| `GET /api/bookings/pending` | 100 | 4.746 | 20 ms | 30 ms | 35 ms | 0 / 0 |
| `POST /api/bookings` (ghi trong transaction) | 10 | 2.006 | 5 ms | 7 ms | 15 ms | 0 / 0 |
| `POST /api/bookings` | 100 | 2.136 | 45 ms | 63 ms | 72 ms | 0 / 0 |
| `POST /api/auth/login` (băm scrypt) | 1 | **29** | 34 ms | 42 ms | 47 ms | 0 / 0 |
| `POST /api/auth/login` | 10 | 36 | 289 ms | 298 ms | 304 ms | 0 / 0 |
| `POST /api/auth/login` | 50 | 44 | **1.444 ms** | 1.487 ms | **2.572 ms** | 0 / 0 |

Sau toàn bộ các lượt đo, server vẫn sống, RAM khoảng 84 MB, log lỗi rỗng.

### Kết luận

- **Server không sập** ở mọi mức đã thử, kể cả 500 kết nối đồng thời: không có lỗi 5xx, không lỗi mạng. Khi quá tải thì request **xếp hàng và chậm dần**, không bị rơi.
- **Đọc lịch:** khoảng **3.400 request/giây**. **Gửi yêu cầu (ghi):** khoảng **2.100 request/giây**. Với một khoa (vài nghìn sinh viên), con số này dư rất nhiều, vì giờ cao điểm thực tế chỉ vài chục request/giây.
- **Điểm nghẽn thật là đăng nhập: chỉ khoảng 30-44 lượt/giây**, vì mỗi lượt phải băm mật khẩu scrypt (khoảng 30 ms CPU).

### ⚠️ Điểm yếu: đăng nhập làm chậm cả hệ thống

Code đang dùng `crypto.scryptSync` (bản đồng bộ) trong [server/src/utils/password.js](../server/src/utils/password.js). Node chạy một luồng, nên trong lúc băm mật khẩu **mọi request khác phải chờ**.

Số đo: khi có 20 luồng liên tục đăng nhập, request đơn giản nhất `/api/health` (bình thường 4 ms) tăng lên **579 ms** và chỉ còn **10 request/giây**.

| Tình huống | Điều gì xảy ra |
|---|---|
| 200 sinh viên đăng nhập cùng lúc (đầu kỳ đăng ký) | Mỗi người chờ khoảng 5 giây; trong lúc đó xem lịch, duyệt cũng bị chậm theo |
| Ai đó cố tình gửi đăng nhập liên tục (dò mật khẩu) | Không có giới hạn số lần thử, nên hệ thống chậm cho mọi người. Đây là kiểu "sập" thực tế nhất: không văng lỗi, nhưng **không phản hồi kịp** |

**Trả lời câu hỏi "tối đa bao nhiêu request thì sập":** trong phép đo không có mức nào làm tiến trình chết. Ngưỡng dùng được trên máy này là:
- khoảng **3.000 request đọc/giây** hoặc **2.000 request ghi/giây** với độ trễ dưới 200 ms;
- nhưng chỉ khoảng **40 lượt đăng nhập/giây**; vượt mức này thì toàn hệ thống chậm theo cấp số.

---

## 3. Hai giảng viên cùng đặt một phòng cùng giờ

### Quy tắc áp dụng
- **BR-04:** chỉ chặn ngay khi trùng với lịch **đã duyệt**.
- **BR-05:** trùng với yêu cầu **đang chờ** thì vẫn cho gửi, cùng chờ duyệt.
- **BR-09:** duyệt một yêu cầu thì mọi yêu cầu đang chờ trùng giờ **tự bị từ chối**.
  - Lý do "Ưu tiên lịch giảng dạy" chỉ dùng khi lịch được duyệt của giảng viên và yêu cầu bị từ chối của sinh viên.
  - **Giảng viên với giảng viên** thì không ai ưu tiên hơn ai: lý do là "Trùng lịch đã duyệt".
- **BR-06:** duyệt luôn kiểm tra lại trùng lịch **trong cùng một transaction**.

### Các trường hợp

| Trường hợp | Kết quả |
|---|---|
| Hai GV gửi cùng lúc, chưa ai được duyệt | **Cả hai được nhận**, trạng thái CHỜ DUYỆT; quản lý thấy cột "Trùng giờ: 1 yêu cầu chờ" |
| Quản lý duyệt GV Minh | Minh ĐÃ DUYỆT; GV Hoa **tự động TỪ CHỐI**, lý do "Trùng lịch đã duyệt"; Hoa thấy lý do và nhận thông báo |
| Quản lý (hoặc 2 quản lý) bấm duyệt **cả hai cùng lúc** | Request đến trước thắng; request sau nhận 409 `INVALID_STATUS` ("đã được xử lý") hoặc `BOOKING_CONFLICT`. **Không bao giờ có 2 lịch được duyệt trùng nhau** |
| GV Hoa gửi **sau khi** Minh đã được duyệt | Bị chặn ngay: 409 `BOOKING_CONFLICT` "Phòng P2 đã được duyệt 09:00-11:00 ngày …" |
| Một GV đặt 2 phòng khác nhau cùng giờ | Bị chặn: 409 `OVERLAPS_OWN_BOOKING` (BR-13) |

### Đã kiểm chứng bằng chạy thật

| Thử nghiệm | Kết quả đo |
|---|---|
| GV Minh và GV Hoa gửi P2 09:00-11:00 **song song** | Cả hai `201 PENDING` |
| Quản lý gửi 2 lệnh duyệt **song song** | Minh `200 APPROVED` (tự từ chối Hoa); Hoa `409 INVALID_STATUS`. Cuối cùng P2 chỉ có 1 lịch ĐÃ DUYỆT |
| **50 request** cùng lúc đặt vào khung đã duyệt | 50/50 bị chặn `BOOKING_CONFLICT` |
| Lặp **20 lần**: 2 GV gửi song song rồi duyệt cả hai song song | **0/20** lần có 2 lịch ĐÃ DUYỆT trùng nhau |

### Vì sao không bị "đua" (race condition)

```mermaid
sequenceDiagram
  participant M as Duyệt GV Minh
  participant H as Duyệt GV Hoa
  participant S as bookingService
  participant DB as SQLite
  M->>S: approve(Minh)
  H->>S: approve(Hoa)
  S->>DB: BEGIN IMMEDIATE (giữ khóa ghi)
  Note over S,DB: Request của Hoa phải chờ khóa
  S->>DB: Minh còn PENDING? Không trùng APPROVED? → duyệt
  S->>DB: Tự từ chối Hoa (trùng giờ, BR-09)
  S->>DB: COMMIT
  S-->>M: 200 APPROVED
  S->>DB: BEGIN IMMEDIATE
  S->>DB: Hoa còn PENDING? → Không (đã REJECTED)
  S-->>H: 409 INVALID_STATUS
```

Có 3 lớp bảo vệ:
1. Node xử lý JavaScript trên một luồng, và better-sqlite3 chạy đồng bộ, nên một transaction không bị request khác chen ngang giữa chừng.
2. Kiểm tra và ghi nằm trong `db.transaction(...).immediate()`, nên SQLite giữ **khóa ghi** suốt từ lúc kiểm tra tới lúc ghi. Kể cả sau này chạy nhiều tiến trình, transaction vẫn được xếp hàng.
3. Lúc duyệt luôn kiểm tra lại cả trạng thái (còn PENDING không) lẫn trùng lịch, không tin dữ liệu cũ trên màn hình quản lý.

---

## 4. Đề xuất cải thiện (chưa làm, cần bạn duyệt)

| Ưu tiên | Việc | Tác dụng | Công sức |
|---|---|---|---|
| 1 | Đổi `scryptSync` sang `crypto.scrypt` (bất đồng bộ, chạy trên thread pool) | Đăng nhập không còn làm chậm các request khác | Khoảng 10 phút, có sẵn test |
| 2 | Giới hạn đăng nhập sai, ví dụ 5 lần/phút cho mỗi IP hoặc tài khoản | Chống dò mật khẩu và chống làm chậm hệ thống | Khoảng 15 phút |
| 3 | Phiên hết hạn (ví dụ 8 giờ) và dọn bảng `sessions` | Bảng phiên không phình mãi (mỗi lần đăng nhập thêm 1 dòng) | Khoảng 10 phút |
| 4 | Thông báo realtime (WebSocket) thay cho hỏi lại server mỗi 5-10 giây | Giảm khoảng 6-12 request/phút cho mỗi người đang mở trang | Lớn hơn, để sau |

Nếu vượt quy mô một khoa (nhiều nghìn người dùng cùng lúc), nên chuyển sang PostgreSQL và chạy nhiều tiến trình sau load balancer. Với phạm vi đề bài thì SQLite là đủ.
