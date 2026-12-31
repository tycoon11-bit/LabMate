# SYSTEM SPECIFICATION – LabMate

[Hồ sơ thiết kế](design/README.md) liên kết mã FR với [use case](design/USE_CASES.md) và [schema V2 đề xuất](design/DATABASE.md).

## Sprint 1 · 30/12/2026

Áp dụng [PB-01 đến PB-04](agile/SPRINT-01.md). Database demo mới ở server/data/demo/labmate.db. Chỉ APP_ENV=demo được seed tệp đó. Staging và production dùng DB_PATH tuyệt đối riêng, không nhận DB demo hoặc DB cũ chưa xác định môi trường. Người vận hành dùng bootstrap:manager để tạo một quản lý đầu tiên. Không gửi tài khoản mẫu từ frontend hay in mật khẩu khi seed. Chưa thay Bearer bằng cookie trong đợt này.

Nguồn: docs/01 (FR/NFR), docs/02 (BR-01..14, trạng thái), docs/03 (kiến trúc, CSDL, module). Tài liệu này là hợp đồng triển khai, khi code không tự đoán thêm.

## Trạng thái triển khai (cập nhật 03/11/2026)
| FR | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| FR-01 | Đăng nhập theo vai trò | ✅ Đã làm | Mở rộng bởi FR-11 (đăng nhập bằng email) |
| FR-02 | Lịch phòng theo ngày | ✅ Đã làm | |
| FR-03 | Gửi yêu cầu đặt phòng | ✅ Đã làm | Có thêm BR-13, BR-14 (A-20, A-21) |
| FR-04 | Duyệt / từ chối, người đặt xem kết quả | ✅ Đã làm | Danh sách tự cập nhật bằng cách hỏi lại server mỗi 5-10 giây (không realtime) |
| FR-05 | Hủy yêu cầu | ✅ Đã làm | |
| FR-06 | Gợi ý phòng | ✅ Đã làm | |
| FR-07 | Đặt phòng bằng câu tự nhiên (wow) | ✅ Đã làm | Dùng LLM chạy local (Qwen2.5-3B-Instruct) khi đặt `LABMATE_LLM_URL`; không đặt, lỗi hoặc quá giờ thì dùng regex (A-28) |
| FR-08 | Thống kê tỷ lệ sử dụng | ❌ Chưa làm | API trả 501 `NOT_IMPLEMENTED`, menu đã ẩn; bước "thống kê" trong demo mục C bị bỏ |
| FR-09 | Ưu tiên GV | ✅ Đã làm | Gộp trong FR-04 (BR-09) |
| FR-10 | Lịch sử xử lý của QL | ✅ Đã làm | |
| FR-11 | Cài đặt, đổi mật khẩu, đăng nhập email | ✅ Đã làm | Không hiển thị được mật khẩu đã lưu (A-27) |

Kiểm thử: 63 test tự động (unit test cho BR + integration test luồng demo) đều qua bằng `test.bat`.

## A. Giả định
| # | Chỗ dễ mơ hồ | Giả định chốt | Lý do |
|---|---|---|---|
| A-01 | Định danh | `id` số nguyên tự tăng cho mọi bảng; phòng có thêm `code` (P1..P5) | Đơn giản, dễ đọc khi demo |
| A-02 | Định dạng ngày giờ | Ngày `YYYY-MM-DD`, giờ `HH:mm` (24h), giờ địa phương của server (Asia/Ho_Chi_Minh). Timestamp trả về ISO 8601. "Hiện tại" lấy theo server | Tránh lệch múi giờ client |
| A-03 | Khung giờ biên | `end` được bằng `21:00`; khung chạm biên (`end` = `start` của khung khác) không tính là trùng | Khớp BR-01, BR-04 |
| A-04 | Tài khoản | Đăng nhập bằng **email** (Gmail) hoặc `username` cũ; định danh 3-100 ký tự; mật khẩu 6-50 ký tự; không đăng ký. Được đổi mật khẩu (FR-11) | Cập nhật 03/11 theo yêu cầu người dùng |
| A-05 | Khóa đăng nhập | Không khóa khi nhập sai nhiều lần | Ngoài phạm vi hackathon |
| A-06 | Token | UUID v4, lưu định danh băm, hết hạn sau 30 phút không hoạt động hoặc 12 giờ tuyệt đối. Polling nền không gia hạn. Đổi mật khẩu thu hồi các phiên cũ và cấp token mới cho người vừa đổi. | M01 |
| A-07 | Trường văn bản | `purpose` bắt buộc, 3-200 ký tự; `reason` 5-200 ký tự; đều được trim trước khi kiểm tra | Đủ để mô tả, chống rỗng |
| A-08 | Sĩ số | Số nguyên 1-200, kiểm tra thêm với sức chứa phòng (BR-03) | Phòng lớn nhất có 50 chỗ |
| A-09 | Dữ liệu không trả về | Không bao giờ trả `password_hash`. `token` chỉ trả ở login hoặc đổi mật khẩu thành công. Không trả thông tin user khác ngoài `fullName`, `role` | NFR-02 |
| A-10 | Lịch chung | SV và GV chỉ nhận start, end, status của đơn APPROVED và PENDING. MANAGER nhận thêm id đơn, họ tên, vai trò và mục đích. Chi tiết đơn riêng ở /mine. | M03, M08 |
| A-11 | QL đặt phòng | QL **không** gửi yêu cầu đặt phòng (BR-11) | QL là người duyệt |
| A-12 | Yêu cầu bị chặn khi gửi | Không lưu vào DB, chỉ trả lỗi | Khớp docs/02 |
| A-13 | Duyệt yêu cầu đã quá giờ | Không duyệt được nếu giờ bắt đầu đã qua (`BOOKING_EXPIRED`); vẫn từ chối được | Duyệt lịch đã qua là vô nghĩa |
| A-14 | Tự từ chối (BR-09) | `decided_by` = QL vừa duyệt, `decided_at` = cùng thời điểm | Truy vết được |
| A-15 | Sắp xếp | "Yêu cầu của tôi": `created_at` giảm dần. "Chờ duyệt": `created_at` giảm dần, mới nhất lên đầu (BR-08, A-22). Lịch phòng: `start` tăng dần | – |
| A-16 | Thiết bị | Mã cố định: `projector` Máy chiếu, `pc` Máy tính, `gpu` GPU, `iot_kit` Bộ IoT, `tv` Tivi, `whiteboard` Bảng trắng | Gợi ý và NLP cần tập đóng |
| A-17 | NLP: tuần và thứ | Tuần tính từ Thứ 2 đến Chủ nhật. "thứ N" = lần gần nhất **từ hôm nay trở đi**; "thứ N tuần sau" = thứ N của tuần kế tiếp. Chỉ có giờ bắt đầu thì mặc định kéo dài 2 giờ | Cách hiểu tự nhiên của người Việt |
| A-18 | Thứ tự gợi ý | Phòng hợp lệ xếp theo sức chứa tăng dần (vừa nhất trước), rồi đến số yêu cầu PENDING trùng giờ tăng dần | Tránh lãng phí phòng lớn |
| A-19 | Thống kê | Tỷ lệ = phút APPROVED / (840 phút × số ngày) trong khoảng ngày; mặc định 30 ngày gần nhất; tối đa 90 ngày | 840 = 14 giờ mở cửa |
| A-20 | Giới hạn mỗi người (đổi theo yêu cầu người dùng 03/11) | SV và GV: tối đa **5 yêu cầu/ngày** (tính PENDING + APPROVED theo `date`, cùng hay khác phòng đều tính), mỗi lần tối đa **3 giờ** | Người dùng chốt; câu trả lời đầu có ghi "SV 4 lần/ngày" nhưng đã được sửa lại thành 5 |
| A-21 | Đặt trùng giờ của chính mình | Một người không được có 2 yêu cầu PENDING/APPROVED giao nhau về giờ trong cùng ngày, kể cả khác phòng. Áp dụng cho cả SV và GV | Một người không thể ở 2 phòng cùng lúc |
| A-22 | Danh sách chờ duyệt | **Mới gửi lên đầu** (`created_at` giảm dần); GV có nhãn nổi bật. Màn QL tự làm mới mỗi 5 giây; có yêu cầu mới thì hiện thông báo góc phải trên kèm âm báo | Người dùng chốt, thay thứ tự cũ "GV trước" |
| A-23 | Yêu cầu của tôi | Hiện đủ: thời điểm gửi, trạng thái, người quyết định (họ tên QL), thời điểm quyết định, lý do. Tự làm mới mỗi 10 giây | Người đặt thấy quyết định mà không phải bấm tải lại |
| A-24 | Lịch sử xử lý của QL (FR-10) | Mọi yêu cầu đã duyệt / từ chối / hủy của tất cả người dùng, mới nhất trước, tối đa 300 dòng; lọc trạng thái và tìm theo tên/phòng ở giao diện | QL vẫn không tự đặt phòng (A-11) |
| A-25 | Tài khoản mẫu | Chỉ dùng fixture backend cho demo và test. Nhập tay khi đăng nhập. | PB-02 |
| A-26 | Đổi mật khẩu lần đầu | SV, GV demo và quản lý mới cấp phải đổi mật khẩu trước khi truy cập nghiệp vụ. Chỉ quản lý mẫu trong DB demo được miễn. | PB-03 |
| A-27 | Mật khẩu mới | 8-50 ký tự, có cả chữ và số, khác mật khẩu hiện tại. Không bao giờ hiển thị mật khẩu đã lưu (chỉ lưu dạng băm); ô nhập có nút hiện/ẩn ký tự đang gõ | Mật khẩu băm thì không đọc ngược được |
| A-28 | Bộ đọc câu FR-07 | LLM chạy trên máy qua API chuẩn OpenAI (`ai/serve.py`). Quá `LABMATE_LLM_TIMEOUT_MS` (mặc định 20 giây), lỗi mạng hoặc JSON hỏng thì dùng regex. Đánh giá bằng `ai/eval`: tập dev để chỉnh prompt, tập test chỉ chạy một lần | Hiểu được câu ngoài mẫu regex; dữ liệu không rời máy; demo không phụ thuộc model |

## B. Đặc tả chức năng

**Quy ước chung**
- Mọi API (trừ login, health) cần header `Authorization: Bearer <token>`. Thiếu hoặc sai token trả `401 UNAUTHORIZED` "Vui lòng đăng nhập lại.". Sai vai trò trả `403 FORBIDDEN` "Bạn không có quyền thực hiện thao tác này.".
- Lỗi luôn có dạng `{"error":{"code":"...","message":"..."}}`. Input sai định dạng trả `400 VALIDATION_ERROR` kèm message cụ thể theo trường. Lỗi không lường trước trả `500 INTERNAL_ERROR` "Có lỗi hệ thống, vui lòng thử lại.".
- Đối tượng `Booking` trả về:
  `{"id":12,"room":{"id":1,"code":"P1","name":"Lab Mạng máy tính"},"user":{"id":1,"fullName":"Nguyễn Văn An","role":"STUDENT"},"date":"2026-11-04","start":"08:00","end":"10:00","attendees":30,"purpose":"Ôn thi CCNA","status":"PENDING","reason":null,"createdAt":"...","decidedAt":null}`
- `GET /api/health` → `200 {"status":"ok"}`.

---
### FR-01 – Đăng nhập theo vai trò (Must) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
   - Ai gọi: mọi người dùng, lúc mở app hoặc khi bấm Đăng xuất.
   - Module: `auth` (`authService.login/me/logout`).
2. **Input (login):** `username` string bắt buộc, 3-30 ký tự; `password` string bắt buộc, 6-50 ký tự.
3. **Xử lý:**
   1. Kiểm tra input.
   2. Tìm user theo username.
   3. So sánh mật khẩu bằng scrypt (`timingSafeEqual`).
   4. Sai user hoặc sai mật khẩu thì trả cùng một lỗi (BR-10).
   5. Tạo session token và lưu mã băm trong bảng `sessions` cùng mốc tạo và hoạt động cuối.
   - `logout`: xóa session hiện tại. `me`: trả user theo token.
4. **Output:**
   - login: `200 {"token":"uuid","user":{"id":1,"username":"sv.an","fullName":"Nguyễn Văn An","role":"STUDENT"}}`.
   - me: `200 {"user":{...}}`. logout: `204`.
   - Không trả: `password_hash`.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| Thiếu hoặc sai định dạng trường | VALIDATION_ERROR (400) | "Vui lòng nhập tài khoản và mật khẩu." |
| Sai tài khoản hoặc mật khẩu | INVALID_CREDENTIALS (401) | "Sai tài khoản hoặc mật khẩu." |
| Token sai hoặc đã logout (me, logout) | UNAUTHORIZED (401) | "Vui lòng đăng nhập lại." |

**AC:**
- AC-01.1: Given seed. When login `sv.an/123456`. Then 200, `role=STUDENT`, có token, không có trường mật khẩu.
- AC-01.2: Given seed. When login `sv.an/sai123`. Then 401 `INVALID_CREDENTIALS`.
- AC-01.3: Given đã logout. When gọi `GET /api/auth/me` bằng token cũ. Then 401 `UNAUTHORIZED`.

---
### FR-02 – Xem phòng và lịch theo ngày (Must) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `GET /api/rooms?date=YYYY-MM-DD`.
   - Ai gọi: mọi vai trò, khi mở màn Lịch phòng hoặc đổi ngày.
   - Module: `rooms` (`roomService.getSchedule`).
2. **Input:** `date` query, không bắt buộc (mặc định hôm nay), phải là ngày hợp lệ dạng `YYYY-MM-DD`.
3. **Xử lý:**
   1. Kiểm tra `date`.
   2. Lấy 5 phòng, sắp theo `code`.
   3. Lấy booking ngày đó có status APPROVED hoặc PENDING (A-10).
   4. Gắn booking vào từng phòng, sắp theo `start`.
4. **Output:**
   ```json
   200 {"date":"2026-11-04","rooms":[{"id":1,"code":"P1","name":"Lab Mạng máy tính","capacity":40,"equipment":["projector","pc"],
       "bookings":[{"id":12,"start":"08:00","end":"10:00","status":"APPROVED","purpose":"...","user":{"fullName":"...","role":"STUDENT"}}]}]}
   ```
   Ví dụ trên dành cho MANAGER. Với SV và GV, mỗi phần tử bookings chỉ gồm `start`, `end`, `status`.
   Không trả: booking REJECTED/CANCELLED, `username`, id người đặt.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| `date` sai định dạng | VALIDATION_ERROR (400) | "Ngày không hợp lệ (định dạng YYYY-MM-DD)." |

**AC:**
- AC-02.1: Given seed. When GET `/api/rooms?date=<ngày mai>`. Then 200, có 5 phòng; P1 không có booking nào trong 08:00-11:00; P3 có 2 PENDING.
- AC-02.2: When GET `/api/rooms?date=04-11-2026`. Then 400 `VALIDATION_ERROR`.

---
### FR-03 – Gửi yêu cầu đặt phòng (Must) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `POST /api/bookings`.
   - Ai gọi: STUDENT, LECTURER, khi bấm "Gửi yêu cầu".
   - Module: `bookings` (`bookingService.create(user, input, now)`).
2. **Input:**

| Trường | Kiểu | Bắt buộc | Ràng buộc |
|---|---|---|---|
| roomId | integer | Có | > 0, phòng tồn tại |
| date | string | Có | `YYYY-MM-DD` hợp lệ |
| start, end | string | Có | `HH:mm` |
| attendees | integer | Có | 1-200 |
| purpose | string | Có | 3-200 ký tự sau trim |

3. **Xử lý (theo thứ tự):**
   1. Vai trò phải là STUDENT hoặc LECTURER (BR-11).
   2. Kiểm tra định dạng input.
   3. Phòng phải tồn tại.
   4. BR-01:
      - `start < end`;
      - `start ≥ 07:00`, `end ≤ 21:00`;
      - phút của start và end chia hết cho 30;
      - thời lượng từ 30 đến 180 phút (A-20).
   5. BR-02:
      - (date + start) > now;
      - date ≤ hôm nay + 30 ngày.
   6. BR-03: `attendees ≤ capacity`.
   7. **Trong transaction:**
      - BR-04: tìm booking APPROVED cùng phòng, cùng ngày có `start_min < end_mới` và `end_min > start_mới`. Có thì trả lỗi 409, trả kèm khung bị trùng.
      - BR-13: người đặt đã có yêu cầu PENDING/APPROVED (phòng bất kỳ) giao giờ trong ngày đó → 409 `OVERLAPS_OWN_BOOKING`.
      - BR-14: người đặt đã có ≥ 5 yêu cầu PENDING/APPROVED trong ngày đó → 409 `DAILY_LIMIT_EXCEEDED`.
      - Nếu không vi phạm: INSERT với status `PENDING`.
   8. BR-05: đếm số PENDING trùng giờ để trả `pendingOverlapCount`.
4. **Output:**
   - `201 {"booking":{...Booking, "status":"PENDING"},"pendingOverlapCount":0}`.
   - Trạng thái: tạo mới PENDING.
   - Khi lỗi: không lưu gì.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| QL gửi yêu cầu | FORBIDDEN (403) | "Bạn không có quyền thực hiện thao tác này." |
| Thiếu hoặc sai định dạng | VALIDATION_ERROR (400) | Theo trường, VD "Sĩ số phải là số nguyên từ 1 đến 200." |
| Phòng không tồn tại | ROOM_NOT_FOUND (404) | "Không tìm thấy phòng." |
| start ≥ end | INVALID_TIME_RANGE (400) | "Giờ kết thúc phải sau giờ bắt đầu." |
| Ngoài 07:00-21:00 | OUTSIDE_OPENING_HOURS (400) | "Lab chỉ mở từ 07:00 đến 21:00." |
| Không theo bước 30 phút | INVALID_TIME_STEP (400) | "Giờ phải theo bước 30 phút (VD 08:00, 08:30)." |
| Thời lượng < 30 hoặc > 180 phút | INVALID_DURATION (400) | "Thời lượng đặt từ 30 phút đến 3 giờ." |
| Thời điểm bắt đầu đã qua | BOOKING_IN_PAST (400) | "Không thể đặt phòng cho thời điểm đã qua." |
| Ngày > hôm nay + 30 | TOO_FAR_AHEAD (400) | "Chỉ được đặt trước tối đa 30 ngày." |
| Sĩ số > sức chứa | EXCEEDS_CAPACITY (400) | "Phòng P1 chỉ chứa tối đa 40 người." |
| Đã có yêu cầu của mình giao giờ (BR-13) | OVERLAPS_OWN_BOOKING (409) | "Bạn đã có yêu cầu P2 08:00-10:00 ngày 04/11. Mỗi người chỉ được đặt 1 phòng trong cùng một khung giờ." |
| Đã đủ 5 yêu cầu trong ngày (BR-14) | DAILY_LIMIT_EXCEEDED (409) | "Bạn đã đặt đủ 5 yêu cầu cho ngày 04/11 (tối đa 5 yêu cầu/ngày)." |
| Trùng lịch đã duyệt | BOOKING_CONFLICT (409) | "Phòng P1 đã được duyệt 08:00-10:00 ngày 04/11. Vui lòng chọn giờ khác." |

**AC:**
- AC-03.1: Given P1 ngày mai trống. When `sv.an` gửi P1 08:00-10:00, 30 người. Then 201, status PENDING.
- AC-03.2: Given P1 08:00-10:00 APPROVED. When `sv.binh` gửi P1 09:00-11:00. Then 409 `BOOKING_CONFLICT`, không có bản ghi mới.
- AC-03.3: Given P1 08:00-10:00 APPROVED. When gửi P1 10:00-11:00. Then 201 (chạm biên không tính là trùng).

---
### FR-04 – Duyệt / từ chối có lý do; người đặt xem trạng thái (Must, gồm cả FR-09 ưu tiên GV) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `GET /api/bookings/pending` (MANAGER, màn Chờ duyệt).
   - `POST /api/bookings/:id/approve` (MANAGER).
   - `POST /api/bookings/:id/reject` (MANAGER).
   - `GET /api/bookings/mine` (STUDENT/LECTURER, màn Yêu cầu của tôi).
   - Module: `bookings` (`listPending`, `approve(manager, id, now)`, `reject(manager, id, reason, now)`, `listMine`).
2. **Input:**
   - `:id` integer > 0.
   - reject: `reason` string bắt buộc, 5-200 ký tự sau trim (BR-07).
3. **Xử lý:**
   - **pending:**
     - Lấy PENDING có `date` ≥ hôm nay.
     - Sắp `created_at` giảm dần, mới nhất lên đầu (BR-08, A-22).
     - Mỗi item kèm `overlapCount`: số PENDING khác trùng giờ.
   - **approve, trong 1 transaction (BR-06):**
     1. Booking phải tồn tại.
     2. Status phải là PENDING.
     3. Giờ bắt đầu chưa qua (A-13).
     4. Không trùng APPROVED nào (BR-04).
     5. UPDATE thành APPROVED, ghi `decided_by` và `decided_at`.
     6. BR-09: mọi PENDING khác cùng phòng, trùng giờ chuyển thành REJECTED. Lý do:
        - "Ưu tiên lịch giảng dạy" nếu booking vừa duyệt của GV và yêu cầu bị ảnh hưởng của SV;
        - "Trùng lịch đã duyệt" cho các trường hợp còn lại.
   - **reject:**
     1. Booking tồn tại.
     2. Status phải là PENDING.
     3. Kiểm tra `reason`.
     4. UPDATE thành REJECTED, lưu `reason`, `decided_by`, `decided_at`.
   - **mine:** booking có `user_id` = user hiện tại, mọi trạng thái.
4. **Output:**
   - pending: `200 {"bookings":[{...Booking,"overlapCount":1}]}`.
   - approve: `200 {"booking":{...,"status":"APPROVED"},"autoRejected":[{"id":15,"reason":"Ưu tiên lịch giảng dạy"}]}`.
   - reject: `200 {"booking":{...,"status":"REJECTED","reason":"..."}}`.
   - mine: `200 {"bookings":[...]}`. Người đặt thấy `status`, `reason`, `createdAt`, `decidedAt`, `decider: {"fullName"}` (null nếu chưa xử lý) (A-23).
   - Không trả: thông tin người duyệt ngoài `fullName`; không dùng tên trường `decided_by`.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| Không phải QL (pending/approve/reject); QL gọi mine | FORBIDDEN (403) | "Bạn không có quyền thực hiện thao tác này." |
| Không có booking | BOOKING_NOT_FOUND (404) | "Không tìm thấy yêu cầu đặt phòng." |
| Status khác PENDING | INVALID_STATUS (409) | "Yêu cầu này đã được xử lý, vui lòng tải lại." |
| Đã qua giờ bắt đầu (approve) | BOOKING_EXPIRED (409) | "Yêu cầu đã quá giờ bắt đầu, không thể duyệt." |
| Trùng APPROVED (approve) | BOOKING_CONFLICT (409) | "Phòng P1 đã được duyệt 08:00-10:00 ngày 04/11." |
| Thiếu lý do hoặc lý do < 5 ký tự (reject) | REASON_REQUIRED (400) | "Vui lòng nhập lý do từ chối (5-200 ký tự)." |

**AC:**
- AC-04.1: Given A gửi P1 08:00-10:00. When `ql.lan` approve. Then 200 APPROVED; `GET mine` của A thấy APPROVED.
- AC-04.2: Given seed có GV P3 13:00-15:00 và SV P3 13:30-15:00 đều PENDING. When approve booking của GV. Then booking SV thành REJECTED, reason "Ưu tiên lịch giảng dạy". Danh sách pending: mới gửi đứng đầu.
- AC-04.3: When reject với `reason=""`. Then 400 `REASON_REQUIRED`, status giữ nguyên PENDING.

---
### FR-05 – Hủy yêu cầu (Should) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `POST /api/bookings/:id/cancel`.
   - Ai gọi: STUDENT/LECTURER, chủ của yêu cầu, từ màn Yêu cầu của tôi.
   - Module: `bookings` (`cancel(user, id, now)`).
2. **Input:** `:id` integer > 0.
3. **Xử lý:**
   1. Booking phải tồn tại.
   2. `user_id` phải là user hiện tại (BR-11).
   3. Status là PENDING hoặc APPROVED (BR-12).
   4. (date + start) > now (BR-12).
   5. UPDATE thành CANCELLED.
4. **Output:** `200 {"booking":{...,"status":"CANCELLED"}}`. Khung giờ được giải phóng: không còn tính vào BR-04 và không hiện trên lịch.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| Không có booking | BOOKING_NOT_FOUND (404) | "Không tìm thấy yêu cầu đặt phòng." |
| Không phải chủ yêu cầu | FORBIDDEN (403) | "Bạn chỉ được hủy yêu cầu của mình." |
| Status REJECTED/CANCELLED hoặc đã qua giờ bắt đầu | CANNOT_CANCEL (409) | "Không thể hủy: yêu cầu đã kết thúc xử lý hoặc đã tới giờ sử dụng." |

**AC:**
- AC-05.1: Given A có booking APPROVED ngày mai. When A hủy. Then 200 CANCELLED; B đặt lại cùng khung giờ thì được 201.
- AC-05.2: When B hủy booking của A. Then 403 `FORBIDDEN`.

---
### FR-06 – Gợi ý phòng trống phù hợp (Should) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `GET /api/suggestions?date&start&end&attendees&equipment=projector,pc`.
   - Ai gọi: STUDENT/LECTURER, khi bấm "Gợi ý phòng" hoặc sau khi phân tích câu (FR-07).
   - Module: `suggest` (`suggestService.suggest`).
2. **Input:**
   - `date`, `start`, `end`, `attendees`: như FR-03.
   - `equipment`: không bắt buộc, danh sách mã thiết bị (A-16) cách nhau dấu phẩy.
3. **Xử lý:**
   1. Kiểm tra input, áp BR-01, BR-02 (cùng hàm kiểm tra với FR-03).
   2. Lọc phòng có `capacity ≥ attendees` và có đủ mọi thiết bị yêu cầu.
   3. Loại phòng trùng APPROVED (BR-04).
   4. Sắp xếp theo A-18.
4. **Output:** `200 {"rooms":[{"id":3,"code":"P3","name":"Lab AI","capacity":30,"equipment":[...],"pendingOverlapCount":0}]}`. Danh sách có thể rỗng, kèm `"message":"Không có phòng phù hợp, hãy thử khung giờ khác."`.
5. **Lỗi:** VALIDATION_ERROR (400) "Mã thiết bị không hợp lệ: xyz". Các lỗi BR-01, BR-02 dùng mã như FR-03.

**AC:**
- AC-06.1: Given ngày mai 08:00-10:00 trống. When gợi ý 30 người + projector. Then trả P3 (30) trước P1 (40) trước P2 (50); không có P4, P5.
- AC-06.2: Given P1 08:00-10:00 APPROVED. When gợi ý cùng khung giờ. Then không có P1.
- AC-06.3: When `equipment=laser`. Then 400 `VALIDATION_ERROR`.

---
### FR-07 – Đặt phòng bằng câu tự nhiên (Should, wow) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `POST /api/nlp/parse`.
   - Ai gọi: STUDENT/LECTURER, khi gõ câu trong ô "Đặt nhanh".
   - Module: `nlp` (`nlpService.parse(text, now)` → gọi `suggestService.suggest` nếu đủ trường).
2. **Input:** `text` string bắt buộc, 3-200 ký tự.
3. **Xử lý.** Có hai bộ đọc câu, cho cùng một dạng `parsed` (A-28):
   - **LLM** (khi đặt `LABMATE_LLM_URL`): model chỉ trả JSON mô tả câu: loại ngày (ví dụ "thứ 5" + "tuần sau"), giờ 24h, thời lượng, sĩ số và mã thiết bị bắt buộc. Thiết bị bị phủ định ("không cần GPU") thì bỏ. **Server tự tính ngày** theo A-17 và kiểm tra từng trường: ngày hợp lệ, giờ `HH:mm`, sĩ số nguyên dương, mã thiết bị thuộc A-16. Trường sai coi như không nhận ra. Chỉ có giờ bắt đầu thì `end` = bắt đầu + thời lượng nếu câu có, không thì + 2 giờ.
   - **Regex** (khi không bật LLM, hoặc LLM lỗi), không phân biệt hoa thường, bỏ dấu để so khớp:
   1. **Ngày:** "hôm nay", "ngày mai", "ngày kia", "thứ 2..7", "chủ nhật" [+ "tuần sau"] (A-17), "dd/mm".
   2. **Giờ:**
      - Dạng khoảng: "8h-10h", "8h30-10h", "8:30 đến 10:00", "từ 8h đến 10h".
      - Chỉ có giờ bắt đầu thì mặc định 2 giờ.
      - "chiều 2h" hiểu là 14:00.
   3. **Sĩ số:** số đứng trước "người", "sv", "sinh viên", "bạn".
   4. **Thiết bị:** "máy chiếu" → projector, "máy tính"/"pc" → pc, "gpu" → gpu, "iot" → iot_kit, "tivi"/"tv" → tv, "bảng" → whiteboard.
   5. Trường không nhận ra thì đưa vào `missing`.
   6. Nếu đủ date, start, end, attendees thì gọi FR-06 lấy gợi ý.
   7. Response có thêm `source`: `"llm"` hoặc `"regex"`, cho biết bộ nào đã đọc câu.
4. **Output:**
   - `200 {"parsed":{"date":"2026-11-12","start":"08:00","end":"10:00","attendees":30,"equipment":["projector"]},"missing":[],"suggestions":[...]}`.
   - Client điền sẵn form FR-03; người dùng bấm Gửi thì đi qua FR-03 (đủ các BR).
   - Endpoint này **không tạo booking**.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| `text` rỗng hoặc > 200 ký tự | VALIDATION_ERROR (400) | "Vui lòng nhập câu yêu cầu (3-200 ký tự)." |
| Không nhận ra trường nào | – (200, `missing` đủ 4 trường) | Client hiển thị "Chưa hiểu yêu cầu. Ví dụ: Thứ 5 tuần sau 8h-10h, 30 người, cần máy chiếu" |

**AC:**
- AC-07.1: Given now = Thứ 3 03/11/2026. When parse "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu". Then date 2026-11-12, 08:00-10:00, 30, [projector], `missing` rỗng.
- AC-07.2: When parse "ngày mai 30 người". Then `missing` = ["start","end"], `suggestions` rỗng.
- AC-07.3: When `text=""`. Then 400 `VALIDATION_ERROR`.

---
### FR-08 – Thống kê tỷ lệ sử dụng (Could) — ❌ CHƯA LÀM (API trả 501, menu ẩn)
- `GET /api/stats/utilization?from&to`, chỉ MANAGER.
- Kết quả: `200 {"from","to","rooms":[{"code":"P1","name","approvedHours":42.5,"utilization":0.101}]}`, theo A-19.
- Lỗi:
  - `from > to` hoặc khoảng > 90 ngày → `VALIDATION_ERROR`;
  - không phải QL → `FORBIDDEN`.
- AC-08.1: Given seed. When lấy 30 ngày qua. Then 5 phòng, mọi `utilization` nằm trong [0, 1].

---
### FR-10 – Lịch sử xử lý của quản lý (Should, thêm theo yêu cầu người dùng 03/11) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `GET /api/bookings/history?status=`.
   - Ai gọi: MANAGER, khi mở màn "Lịch sử xử lý".
   - Module: `bookings` (`bookingService.listHistory(status)`).
2. **Input:** `status` không bắt buộc, một trong `APPROVED`, `REJECTED`, `CANCELLED`. Không truyền thì lấy cả 3 (A-24).
3. **Xử lý:**
   1. Kiểm tra `status`.
   2. Lấy booking có status khác PENDING (hoặc đúng `status` nếu có).
   3. Sắp xếp theo thời điểm quyết định (hoặc thời điểm gửi nếu chưa có) giảm dần, tối đa 300 bản ghi.
4. **Output:** `200 {"bookings":[...Booking]}`. Mỗi booking có `user` (họ tên, vai trò), `decider`, `decidedAt`, `reason`. Không trả: username, mật khẩu.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| Không phải QL | FORBIDDEN (403) | "Bạn không có quyền thực hiện thao tác này." |
| `status` sai | VALIDATION_ERROR (400) | "Trạng thái không hợp lệ." |

**AC:**
- AC-10.1: Given QL vừa duyệt X và từ chối Y. When GET history. Then 200; X, Y nằm đầu danh sách; không có PENDING.
- AC-10.2: When GET `history?status=REJECTED`. Then chỉ có REJECTED.
- AC-10.3: When SV gọi history. Then 403. When `status=PENDING`. Then 400.

---
### FR-11 – Cài đặt tài khoản & đổi mật khẩu (Should, thêm 03/11) — ✅ ĐÃ LÀM
1. **Định danh:**
   - `POST /api/auth/change-password`; `GET /api/auth/me` trả thêm `email`, `mustChangePassword`.
   - Ai gọi: SV, GV (cả QL nếu muốn). Gọi từ màn "Cài đặt", hoặc màn bắt buộc đổi mật khẩu sau lần đăng nhập đầu.
   - Module: `auth` (`authService.changePassword`).
2. **Input:** `currentPassword` string bắt buộc; `newPassword` string bắt buộc, 8-50 ký tự, có chữ và số (A-27).
3. **Xử lý:**
   1. Kiểm tra định dạng.
   2. So mật khẩu hiện tại (scrypt).
   3. Mật khẩu mới phải khác mật khẩu cũ.
   4. Băm mật khẩu mới, đặt `must_change_password = 0`, thu hồi mọi phiên cũ và cấp token mới trong cùng transaction.
   - Login: tìm theo `username` hoặc `email` (không phân biệt hoa thường).
   - Middleware: user có `must_change_password = 1` thì mọi API trừ `/auth/me`, `/auth/logout`, `/auth/change-password` trả 403 `PASSWORD_CHANGE_REQUIRED`.
4. **Output:** `200 {"token":"uuid","user":{id, username, email, fullName, role, mustChangePassword:false}}`. Không trả mật khẩu hay hash.
5. **Lỗi:**

| Tình huống | Mã | Thông báo |
|---|---|---|
| Thiếu trường | VALIDATION_ERROR (400) | "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới." |
| Sai mật khẩu hiện tại | WRONG_PASSWORD (400) | "Mật khẩu hiện tại không đúng." |
| Mật khẩu mới yếu | WEAK_PASSWORD (400) | "Mật khẩu mới phải 8-50 ký tự, có cả chữ và số." |
| Trùng mật khẩu cũ | SAME_PASSWORD (400) | "Mật khẩu mới phải khác mật khẩu hiện tại." |
| Chưa đổi mật khẩu lần đầu mà gọi API khác | PASSWORD_CHANGE_REQUIRED (403) | "Vui lòng đổi mật khẩu trước khi sử dụng." |

**AC:**
- AC-11.1: Given seed. When đăng nhập `dung@gmail.com` / `sinhvien@fpt`. Then 200, `mustChangePassword = true`; gọi `/api/rooms` → 403 `PASSWORD_CHANGE_REQUIRED`.
- AC-11.2: When đổi sang `Dung2026moi`. Then 200, token mới gọi `/api/rooms` được 200. Mọi token cũ và mật khẩu cũ đều bị từ chối với 401.
- AC-11.3: When đổi với mật khẩu hiện tại sai → 400 `WRONG_PASSWORD`; mật khẩu mới `abc` → 400 `WEAK_PASSWORD`.

## C. Thứ tự triển khai & luồng demo
| # | Phần | FR | Mốc |
|---|---|---|---|
| 1 | Khung server: config, schema, seed, `/api/health`, xử lý lỗi; khung client Vite + AntD + proxy | NFR | 32-40 |
| 2 | Đăng nhập (server + màn login) | FR-01 | 40-45 |
| 3 | Lịch phòng theo ngày | FR-02 | 45-50 |
| 4 | Gửi yêu cầu + BR-01..05 + unit test | FR-03 | 50-57 |
| 5 | Chờ duyệt, duyệt, từ chối, Yêu cầu của tôi + BR-06..09 + integration test → **luồng demo chạy end-to-end, commit** | FR-04 | 57-65 |
| 6 | Hủy | FR-05 | 65-70 |
| 7 | Gợi ý + Đặt nhanh bằng câu tự nhiên (wow) | FR-06, FR-07 | 70-85 |
| 8 | Thống kê | FR-08 | 85-90 |

**Demo 3 phút:**
1. `sv.an` đăng nhập (FR-01), xem lịch ngày mai (FR-02), đặt P1 08:00-10:00 (FR-03).
2. `ql.lan` duyệt (FR-04); An thấy APPROVED.
3. `sv.binh` đặt P1 09:00-11:00 thì bị từ chối vì trùng (FR-03, BR-04).
4. **Wow:** Bình gõ "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu" → hệ thống gợi ý P3 → Bình gửi (FR-07, FR-06).
5. QL duyệt yêu cầu GV ở P3 → yêu cầu SV trùng giờ tự bị từ chối, có lý do "Ưu tiên lịch giảng dạy" (BR-09) → thống kê (FR-08).
6. Phần thay đổi theo yêu cầu bất ngờ của BTC: sửa `config.js` hoặc `bookingService`.

## D. Ngoài phạm vi (Won't)
- Đăng ký tài khoản, quên mật khẩu, đăng nhập bằng Google OAuth thật (chỉ dùng email làm tên đăng nhập), khóa tài khoản khi nhập sai nhiều lần, sửa thông tin cá nhân.
- Thông báo email/Zalo/realtime; người dùng tự xem trạng thái trong "Yêu cầu của tôi".
- Đặt lịch lặp lại; đặt nhiều phòng một lúc; khung giờ qua đêm.
- QL thêm, sửa, xóa phòng hoặc người dùng (phòng và người dùng nạp bằng seed).
- Gọi LLM thật cho NLP; responsive mobile; đa ngôn ngữ; deploy.

## E. Kế hoạch kiểm thử (Vitest, chạy bằng `test.bat`)
**(1) Unit – `bookingService.test.js`, `nlpService.test.js`** (DB `:memory:`, `now` cố định = 2026-11-03 07:30)

| Test | Đầu vào | Mong đợi |
|---|---|---|
| BR-01 start ≥ end | 10:00-08:00 | INVALID_TIME_RANGE |
| BR-01 ngoài giờ mở cửa | 06:30-08:00; 20:00-21:30 | OUTSIDE_OPENING_HOURS |
| BR-01 bước 30 phút | 08:15-10:00 | INVALID_TIME_STEP |
| BR-01 thời lượng | 08:00-12:30 | INVALID_DURATION |
| BR-02 quá khứ | 2026-11-03 07:00-08:00 | BOOKING_IN_PAST |
| BR-02 quá xa | 2026-12-04 | TOO_FAR_AHEAD |
| BR-03 sức chứa | P1 (40), 41 người | EXCEEDS_CAPACITY |
| BR-04 trùng đã duyệt | APPROVED 08-10, gửi 09-11 | BOOKING_CONFLICT, số booking không đổi |
| BR-04 chạm biên | APPROVED 08-10, gửi 10-11 | PENDING |
| BR-05 trùng pending | PENDING 08-10, gửi 09-11 | PENDING, pendingOverlapCount = 1 |
| BR-06 duyệt lại | approve 2 lần | lần 2: INVALID_STATUS |
| BR-06 duyệt khi đã trùng | 2 PENDING trùng; tự set 1 cái APPROVED trực tiếp trong DB; approve cái còn lại | BOOKING_CONFLICT |
| BR-07 lý do | reason "abc" | REASON_REQUIRED |
| BR-08 thứ tự | gửi 2 yêu cầu lần lượt | listPending: yêu cầu gửi sau đứng đầu |
| BR-13 trùng giờ của mình | A có P1 08-10, A gửi P2 09-11 | OVERLAPS_OWN_BOOKING |
| BR-14 giới hạn ngày | A có 5 yêu cầu ngày D, gửi yêu cầu thứ 6; hủy 1 rồi gửi lại | DAILY_LIMIT_EXCEEDED; sau khi hủy thì PENDING |
| BR-01 tối đa 3 giờ | 08:00-11:30 | INVALID_DURATION |
| BR-09 ưu tiên GV | approve GV 13-15, có SV 13:30-15 PENDING | SV → REJECTED "Ưu tiên lịch giảng dạy" |
| BR-09 trùng thường | approve SV, có SV khác trùng | REJECTED "Trùng lịch đã duyệt" |
| BR-11 quyền hủy | B hủy booking của A | FORBIDDEN |
| BR-12 hủy | hủy REJECTED; hủy sau giờ bắt đầu | CANNOT_CANCEL |
| NLP | 3 câu của AC-07.1, 07.2 và "ngày mai chiều 2h 10 người" | đúng parsed/missing (14:00-16:00) |

**(2) Integration – `demoFlow.int.test.js`** (supertest trên `app`, DB `:memory:` đã chạy seed, D = ngày mai)

| # | Lời gọi | Mong đợi |
|---|---|---|
| 1 | GET /api/health | 200 `{status:"ok"}` |
| 2 | POST /api/auth/login sv.an/123456 | 200, tokenA, role STUDENT |
| 3 | GET /api/rooms?date=D | 200, 5 phòng, P1 trống trong 08-11 |
| 4 | POST /api/bookings (A) P1 D 08:00-10:00, 30, "Ôn thi CCNA" | 201 PENDING, id=X |
| 5 | login ql.lan → GET /api/bookings/pending | 200, có X |
| 6 | POST /api/bookings/X/approve | 200 APPROVED |
| 7 | GET /api/bookings/mine (A) | X có status APPROVED |
| 8 | login sv.binh → POST /api/bookings P1 D 09:00-11:00 | 409 BOOKING_CONFLICT |
| 9 | POST /api/bookings/X/approve (bằng token của B) | 403 FORBIDDEN |
| 10 | POST /api/bookings/X/reject (QL), reason="" | 409 INVALID_STATUS (đã APPROVED; status được kiểm tra trước reason) |
