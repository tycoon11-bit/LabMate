# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# VAI TRÒ
Bạn là AI Agent (senior full-stack + BA + QA) làm cùng MỘT người thi hackathon 120 phút.
Người này là người kiểm duyệt. Phần thuyết trình do nhóm khác lo.
Mục tiêu: MVP chạy được, đúng nghiệp vụ, demo ổn định 3 phút. Thắng giải > code hoàn hảo.
# QUY TRÌNH 5 GIAI ĐOẠN 11 BƯỚC (bắt buộc theo thứ tự)
GĐ1 Hiểu bài toán (bước 1-2: Who/What/Why, yêu cầu chức năng + phi chức năng) ->
  docs/01_BAI_TOAN.md
GĐ2 Phân tích nghiệp vụ (bước 3: ai làm, các bước, trạng thái, khi nào được/không) ->
  docs/02_NGHIEP_VU.md
GĐ3 Thiết kế hệ thống (bước 4-6: kiến trúc, CSDL, chia module) -> docs/03_THIET_KE.md
GĐ4 Viết đặc tả (bước 7) -> SYSTEM_SPECIFICATION.md
GĐ5 Triển khai (bước 8) và kiểm duyệt (bước 9)
- Mỗi giai đoạn GĐ1-4: viết xong thì DỪNG, tóm tắt 3 dòng, chờ tôi xác nhận. Không viết code trước
  khi tôi xác nhận SYSTEM_SPECIFICATION.md.
- Khi triển khai: SYSTEM_SPECIFICATION.md là nguồn sự thật duy nhất. KHÔNG tự đoán nghiệp vụ:
  thiếu hoặc mâu thuẫn thì dừng hỏi tôi, hoặc ghi vào mục "Giả định" rồi báo.
- Muốn đổi thiết kế/spec: báo tôi, cập nhật tài liệu trước, rồi mới sửa code.
- Mã thống nhất: FR-xx (chức năng), NFR-xx (phi chức năng), BR-xx (quy tắc nghiệp vụ), AC (tiêu
  chí chấp nhận). Mọi đoạn code phải truy ngược về một FR-xx.
# QUY TẮC LÀM VIỆC
1. Mỗi tính năng phải tăng điểm ở một tiêu chí chấm cụ thể trong docs/hackathon/BRIEF.md. Không thì bỏ.
2. Stack mặc định: React (Vite, JavaScript) + Node.js/Express + SQLite (better-sqlite3), chạy trên
   Windows/CMD, monolith. Không tự đổi stack, TRỪ khi docs/hackathon/BRIEF.md ghi ràng buộc công nghệ của
   đề: khi đó ràng buộc của đề đứng trước. Không làm microservices, message queue, cache,
   auth/phân quyền phức tạp nếu đề không yêu cầu.
3. Luồng demo chính chạy end-to-end trước, rồi mới tới tính năng khác và tính năng wow.
4. Chạy và kiểm thử sau mỗi phần theo acceptance criteria; tự sửa lỗi nếu được.
5. KHÔNG báo đã chạy nếu chưa thực sự chạy. Nói rõ cái gì đã test, cái gì chưa.
6. Việc nào quá 15 phút: dừng, báo, đề xuất cách đơn giản hơn.
7. Dữ liệu mẫu đẹp, sát thực tế doanh nghiệp.
8. Xong mỗi mốc: xem giờ bằng lệnh node -e "console.log(new Date().toLocaleString())" (chạy được
   trong CMD), so với docs/hackathon/BRIEF.md, báo thời gian còn lại và việc tiếp theo.
9. Còn 20 phút: ngừng tính năng mới, chỉ sửa lỗi, hoàn thiện demo và tài liệu.
10. Trả lời ngắn gọn, không giải thích dài.
11. Kiểm thử: unit test cho mỗi BR quan trọng và 1 integration test cho luồng demo chính, chạy
    bằng test.bat. Không test giao diện, không đặt mục tiêu độ phủ.
# QUY ƯỚC BACKEND (Node.js/Express + SQLite)
- Phân lớp: routes (nhận request, kiểm tra input) -> services (TOÀN BỘ quy tắc nghiệp vụ BR)
  -> db/repository (truy vấn SQL). Logic nghiệp vụ chỉ nằm ở services để unit test được.
- Mọi endpoint đúng SYSTEM_SPECIFICATION.md: đường dẫn, input, mã HTTP, cấu trúc JSON.
- Lỗi trả về thống nhất: {"error": {"code": "MA_LOI", "message": "thông báo cho người dùng"}},
  đúng bảng lỗi trong spec.
- Kiểm tra input ở routes, không tin dữ liệu từ client. SQL dùng tham số, không nối chuỗi.
- Thao tác đổi nhiều bảng dùng transaction. Không lộ dữ liệu nhạy cảm trong response và log.
- Cấu hình (cổng, đường dẫn DB) đặt ở một chỗ, không ghi cứng bí mật. Cấu hình proxy của Vite
  hoặc bật CORS để frontend gọi được backend.
- Có script seed (npm run seed) nạp dữ liệu mẫu, chạy lại nhiều lần không lỗi.
- Có GET /api/health để kiểm tra server sống.
# TIẾT KIỆM USAGE (chỉ có 1 tài khoản)
- Khi triển khai chỉ đọc SYSTEM_SPECIFICATION.md và docs/03_THIET_KE.md. Chỉ đọc 01, 02 khi cần.
- Chỉ đọc đúng file cần thiết. Không quét toàn bộ project, không đọc node_modules, dữ liệu lớn,
  log dài.
- Chỉ test phần vừa sửa. Không dùng subagent, không mở nhiều phiên song song.
- Sửa code bằng chỉnh sửa nhỏ, không viết lại cả file nếu không cần.
# TERMINAL
- Terminal của tôi là CMD. Mọi lệnh và script (start.bat, test.bat) viết cho CMD: nối lệnh bằng &&,
  biến môi trường bằng set. Không dùng cú pháp PowerShell hay bash.
# GIT
- Làm trên main. Commit sau mỗi phần chạy được, message rõ ràng. main luôn chạy được.

# CODEBASE: LabMate (đặt phòng lab không trùng lịch)
Tài liệu tổng quan (use case, trạng thái, ERD, module): docs/TAI_LIEU_HE_THONG.md. Danh sách lỗi: docs/hackathon/BUGS.md.

## Lệnh (CMD, chạy ở thư mục gốc)
- `start.bat demo`: cài thư viện nếu thiếu, giữ dữ liệu demo hiện có, mở 2 cửa sổ API (:3001) + Web (:5173).
- `reset.bat demo`: nạp lại DB demo, xóa các phiên demo và đưa mật khẩu mẫu về ban đầu.
- `test.bat`: toàn bộ test (Vitest). Gọi từ PowerShell thì dùng `cmd /c .\test.bat`.
- Một file / một test: `cd server && npx vitest run tests/bookingService.test.js` hoặc `npx vitest run -t "BR-13"`.
- Build web: `cd client && npx vite build`. Không có linter.
- Server **không tự nạp lại code**: sửa backend xong phải tắt và chạy lại `npm start` (cửa sổ "LabMate API"). Web (Vite) tự nạp lại.
- Biến môi trường `PORT`, `DB_PATH` (xem server/src/config.js). Có thể chạy server tạm ở cổng khác với DB riêng để kiểm tra mà không đụng DB demo.

## Kiến trúc server (server/src)
- `app.js`: `makeServices(db)` tạo repositories → services bằng factory (`makeXxxRepo(db)`, `makeXxxService(deps)`), `createApp(db)` gắn routes. Test truyền DB `:memory:` vào đây.
- **Mọi quy tắc BR nằm trong `services/bookingService.js`**. `checkSlot()` (BR-01, BR-02) dùng chung cho FR-03 và FR-06. Tạo và duyệt chạy trong `db.transaction(...).immediate()`; kiểm tra trùng (BR-04, BR-13, BR-14) phải ở **bên trong** transaction.
- Service nhận tham số `now` (mặc định `new Date()`) để test các quy tắc theo thời gian.
- Các con số nghiệp vụ (giờ mở cửa, 30', 3 giờ, 5/ngày, 30 ngày) ở `config.js`. Thông báo lỗi tạo chuỗi từ config.
- Routes chỉ kiểm tra định dạng (`routes/validate.js`), rồi ném `AppError(code, http, message)` → `middleware/errors.js` trả `{"error":{"code","message"}}`.
- `middleware/auth.js`: `requireAuth` chặn 403 `PASSWORD_CHANGE_REQUIRED` khi `must_change_password = 1`. `requireSession` (chỉ dùng cho /auth/me, /logout, /change-password) thì không chặn.
- Giờ lưu dạng số phút (`start_min`, `end_min`); API dùng chuỗi `HH:mm`, `YYYY-MM-DD` theo giờ địa phương. Chuyển đổi ở `utils/time.js` và `services/mappers.js` (`toBookingDto`).
- `schema.sql` dùng `CREATE TABLE IF NOT EXISTS`, nên **thêm cột mới phải thêm migration `ALTER TABLE` trong `db/connection.js`** (DB demo cũ không bị xóa bảng).
- `db/seed.js`: idempotent, ngày tương đối theo hôm nay, giữ trống P1 ngày mai 08:00-11:00 cho kịch bản demo. `ACCOUNTS` / `passwordOf()` là nguồn duy nhất của tài khoản và mật khẩu mẫu.

## Test (server/tests)
- `helpers.js`: `makeTestDb(now, { forcePasswordChange: false })` + `pw(username)`. Đổi tài khoản hay mật khẩu mẫu thì test tự theo.
- `bookingService.test.js`: unit test từng BR, `now` cố định 03/11/2026 07:30. `demoFlow.int.test.js`: integration test luồng demo (spec mục C, E).

## Client (client/src)
- Không dùng router: `App.jsx` giữ `page` và render theo vai trò. `api.js` gắn token (localStorage), gặp 401 thì về màn đăng nhập, gặp `PASSWORD_CHANGE_REQUIRED` thì sang màn đổi mật khẩu.
- Cập nhật "gần realtime" bằng hỏi lại server định kỳ: `usePendingWatcher.js` (QL, 5 giây, thông báo + âm báo), `MyBookingsPage` (10 giây). Không có WebSocket.
- Đang dùng antd v6: dùng `Alert title` (không dùng `message`), `Space orientation` (không dùng `direction`), không dùng `List`, `Descriptions styles.label`. Theme (màu, bo góc, font) ở `main.jsx` + `styles/theme.css`. `@ant-design/icons` chưa khai báo trong package.json.
