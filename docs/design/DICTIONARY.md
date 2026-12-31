# Từ điển dữ liệu SQLite V2

[Hồ sơ thiết kế](README.md) · [Quy tắc và chuyển đổi](DATABASE.md) · [ERD tổng hợp](diagrams/13-erd-overview.svg) · [DDL](database/schema.sql)

**20 bảng · 106 cột · 22 khóa ngoại.** Đối chiếu theo metadata của schema chạy trong bộ nhớ. Cột có dấu “?” trong ERD cho phép NULL. Thời điểm lưu UTC dạng ISO 8601 có mili giây và đuôi Z. Các trường ngày của lịch dùng năm-tháng-ngày tại Việt Nam.

PK đánh số theo thứ tự khóa ghép. Các cột id kiểu INTEGER là khóa chính tự cấp khi bỏ trống, trừ khóa tham chiếu của ai_feedback. FK mặc định NO ACTION khi xóa cha. CASCADE xóa bản ghi con, SET NULL giữ bản ghi con nhưng bỏ liên kết. Các ràng buộc liên cột và giao dịch còn nằm trong [schema.sql](database/schema.sql) và [rules.sql](database/rules.sql).

## 01 · `schema_migrations` — Lịch sử nâng cấp cấu trúc

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `version` | INTEGER | Không | PK | Số thứ tự thay đổi |
| `applied_at` | TEXT | Không | Mặc định `strftime('%Y-%m-%dT%H:%M:%fZ','now')` | Thời điểm áp dụng theo đồng hồ SQLite |

## 02 · `roles` — Danh mục vai trò

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `code` | TEXT | Không | PK | STUDENT, LECTURER, MANAGER, ADMIN |
| `name` | TEXT | Không | — | Tên hiển thị |

- Duy nhất `(name)`

## 03 · `permissions` — Danh mục quyền

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `code` | TEXT | Không | PK | Mã khả năng mà API kiểm tra |
| `name` | TEXT | Không | — | Tên nghiệp vụ |

- Duy nhất `(name)`

## 04 · `role_permissions` — Phân quyền theo vai trò

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `role_code` | TEXT | Không | PK 1 · FK → `roles.code` | Vai trò nhận quyền |
| `permission_code` | TEXT | Không | PK 2 · FK → `permissions.code` | Quyền được gán |

## 05 · `users` — Danh tính

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Định danh ổn định |
| `username` | TEXT | Không | — | Tên đăng nhập 3–100 ký tự, loại @, NOCASE |
| `full_name` | TEXT | Không | — | Họ tên có nội dung |
| `email` | TEXT | Có | — | Email đăng nhập, NOCASE |
| `password_hash` | TEXT | Không | — | Giá trị băm do dịch vụ tạo |
| `role` | TEXT | Không | FK → `roles.code` | Một vai trò cho mỗi tài khoản |
| `status` | TEXT | Không | Mặc định `'ACTIVE'` | ACTIVE hoặc LOCKED |
| `must_change_password` | INTEGER | Không | Mặc định `1` | 1 buộc đổi mật khẩu, 0 đã đổi |

- Chỉ mục `users_role` `(role, status)`
- Duy nhất `(email)`
- Duy nhất `(username)`

## 06 · `sessions` — Phiên đăng nhập

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `token_hash` | TEXT | Không | PK | Giá trị băm của mã phiên |
| `user_id` | INTEGER | Không | FK → `users.id` · CASCADE | Chủ phiên |
| `created_at` | TEXT | Không | — | Lúc cấp |
| `last_seen_at` | TEXT | Không | — | Hoạt động cuối trước khi hết hạn |
| `expires_at` | TEXT | Không | — | Mốc hết hạn tuyệt đối |

- Chỉ mục `sessions_expiry` `(expires_at)`
- Chỉ mục `sessions_user` `(user_id)`

## 07 · `password_reset_tokens` — Khôi phục tài khoản

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `token_hash` | TEXT | Không | PK | Giá trị băm của mã dùng một lần |
| `user_id` | INTEGER | Không | FK → `users.id` · CASCADE | Chủ tài khoản |
| `issued_at` | TEXT | Không | — | Lúc cấp |
| `expires_at` | TEXT | Không | — | Hạn dùng sau lúc cấp |
| `used_at` | TEXT | Có | — | Lúc đổi thành công, trước khi hết hạn |

- Chỉ mục `reset_user` `(user_id, expires_at)`

## 08 · `login_attempts` — Lịch sử thử đăng nhập

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã lần thử |
| `user_id` | INTEGER | Có | FK → `users.id` · SET NULL | Có thể chưa nhận diện được tài khoản |
| `account_key` | TEXT | Không | — | Khóa giả danh theo định danh đăng nhập |
| `network_key` | TEXT | Không | — | Khóa giả danh theo nguồn truy cập |
| `succeeded` | INTEGER | Không | — | 1 thành công, 0 thất bại |
| `attempted_at` | TEXT | Không | — | Lúc thử |

- Chỉ mục `attempts_network` `(network_key, attempted_at)`
- Chỉ mục `attempts_account` `(account_key, attempted_at)`

## 09 · `rooms` — Phòng học

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã nội bộ |
| `code` | TEXT | Không | — | Mã hiển thị, NOCASE |
| `name` | TEXT | Không | — | Tên có nội dung |
| `capacity` | INTEGER | Không | — | Số chỗ nguyên dương |
| `status` | TEXT | Không | Mặc định `'ACTIVE'` | ACTIVE nhận đơn, INACTIVE ngừng nhận |

- Duy nhất `(code)`

## 10 · `equipment` — Danh mục thiết bị

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `code` | TEXT | Không | PK | Mã tương thích bộ lọc gợi ý |
| `name` | TEXT | Không | — | Tên hiển thị |

- Duy nhất `(name)`

## 11 · `room_equipment` — Trang bị theo phòng

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `room_id` | INTEGER | Không | PK 1 · FK → `rooms.id` | Phòng sở hữu |
| `equipment_code` | TEXT | Không | PK 2 · FK → `equipment.code` | Loại thiết bị có sẵn, chưa quản lý số lượng |

- Chỉ mục `equipment_lookup` `(equipment_code, room_id)`

## 12 · `room_maintenance` — Khoảng bảo trì

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã khoảng khóa |
| `room_id` | INTEGER | Không | FK → `rooms.id` | Phòng bị khóa |
| `date` | TEXT | Không | — | Ngày địa phương hợp lệ |
| `start_min` | INTEGER | Không | — | Phút bắt đầu, từ 420, bội 30 |
| `end_min` | INTEGER | Không | — | Phút kết thúc, tối đa 1260, bội 30 |
| `reason` | TEXT | Không | — | Lý do 5–200 ký tự sau khi cắt khoảng trắng |
| `created_by` | INTEGER | Không | FK → `users.id` | Quản lý tạo lịch |
| `created_at` | TEXT | Không | — | Lúc tạo |

- Chỉ mục `maintenance_slot` `(room_id, date, start_min, end_min)`

## 13 · `bookings` — Yêu cầu đặt phòng

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã đơn |
| `room_id` | INTEGER | Không | FK → `rooms.id` | Phòng được yêu cầu |
| `user_id` | INTEGER | Không | FK → `users.id` | Chủ đơn |
| `date` | TEXT | Không | — | Ngày địa phương hợp lệ |
| `start_min` | INTEGER | Không | — | Phút bắt đầu, từ 420, bội 30 |
| `end_min` | INTEGER | Không | — | Phút kết thúc, tối đa 1260, bội 30 |
| `attendees` | INTEGER | Không | — | Số người nguyên 1–200, tối đa bằng sức chứa |
| `purpose` | TEXT | Không | — | Mục đích 3–200 ký tự sau khi cắt khoảng trắng |
| `status` | TEXT | Không | Mặc định `'PENDING'` | PENDING, APPROVED, REJECTED hoặc CANCELLED |
| `reason` | TEXT | Có | — | Chỉ có khi REJECTED, 5–200 ký tự |
| `created_at` | TEXT | Không | — | Lúc gửi |
| `decided_by` | INTEGER | Có | FK → `users.id` | Quản lý quyết định |
| `decided_at` | TEXT | Có | — | Lúc quyết định, đi cùng decided_by |
| `cancelled_at` | TEXT | Có | — | Lúc hủy, có thể thiếu trên đơn cũ |

- Chỉ mục `bookings_calendar` `(date, status, room_id, start_min)`
- Chỉ mục `bookings_queue` `(status, created_at DESC, id DESC)`
- Chỉ mục `bookings_owner_day` `(user_id, date, status)`
- Chỉ mục `bookings_slot` `(room_id, date, status, start_min, end_min)`

## 14 · `booking_events` — Diễn biến từng đơn

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã sự kiện |
| `booking_id` | INTEGER | Không | FK → `bookings.id` | Đơn liên quan |
| `actor_id` | INTEGER | Có | FK → `users.id` | Người thao tác, để trống khi nhập V1 |
| `kind` | TEXT | Không | — | IMPORTED, CREATED, APPROVED, REJECTED hoặc CANCELLED |
| `old_status` | TEXT | Có | — | Trạng thái trước thay đổi |
| `new_status` | TEXT | Không | — | Trạng thái ghi nhận |
| `reason` | TEXT | Có | — | Lý do từ chối khi có |
| `occurred_at` | TEXT | Không | — | Lúc xảy ra hoặc lúc nhập |

- Chỉ mục `events_booking` `(booking_id, id)`

## 15 · `notifications` — Hộp thư

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã thông báo |
| `event_id` | INTEGER | Không | FK → `booking_events.id` | Sự kiện quyết định |
| `user_id` | INTEGER | Không | FK → `users.id` | Người nhận |
| `read_at` | TEXT | Có | — | Để trống khi chưa đọc |

- Chỉ mục `inbox` `(user_id, read_at, id DESC)`
- Duy nhất `(event_id, user_id)`

## 16 · `audit_logs` — Nhật ký nghiệp vụ

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã mục ghi |
| `actor_id` | INTEGER | Có | FK → `users.id` | Người thực hiện, có thể là tác vụ hệ thống |
| `request_id` | TEXT | Không | — | Mã liên kết các thao tác của cùng một yêu cầu |
| `action` | TEXT | Không | — | Tên hành động theo danh sách cho phép |
| `entity_type` | TEXT | Không | — | Loại đối tượng |
| `entity_id` | TEXT | Không | — | Định danh trong loại đối tượng |
| `old_status` | TEXT | Có | — | Trạng thái cũ nếu có |
| `new_status` | TEXT | Có | — | Trạng thái mới nếu có |
| `occurred_at` | TEXT | Không | — | Thời điểm ghi nhận |

- Chỉ mục `audit_trace` `(request_id)`
- Chỉ mục `audit_object` `(entity_type, entity_id, occurred_at)`

## 17 · `ai_model_versions` — Phiên bản mô hình

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã nội bộ |
| `version` | TEXT | Không | — | Nhãn phát hành |
| `base_revision` | TEXT | Không | — | Phiên bản mô hình nền |
| `adapter_sha256` | TEXT | Không | — | Mã băm adapter, 64 ký tự |
| `manifest_sha256` | TEXT | Không | — | Mã băm tệp kê khai, 64 ký tự |
| `status` | TEXT | Không | — | CANDIDATE, ACTIVE hoặc RETIRED |
| `created_at` | TEXT | Không | — | Lúc đăng ký |

- Duy nhất `one_active_model` `(status)` khi `status = 'ACTIVE'`
- Duy nhất `(version)`

## 18 · `ai_conversations` — Hội thoại

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã nội bộ, API kiểm tra thêm phiên và chủ sở hữu |
| `user_id` | INTEGER | Không | FK → `users.id` · CASCADE | Người đặt |
| `created_at` | TEXT | Không | — | Lúc mở |
| `expires_at` | TEXT | Không | — | Hạn xóa sau lúc mở |

- Chỉ mục `conversations_expiry` `(expires_at)`

## 19 · `ai_turns` — Dấu vết xử lý từng lượt

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `id` | INTEGER | Không | PK | Mã lượt |
| `conversation_id` | INTEGER | Không | FK → `ai_conversations.id` · CASCADE | Hội thoại chứa lượt |
| `turn_no` | INTEGER | Không | — | Thứ tự từ 1 |
| `model_id` | INTEGER | Có | FK → `ai_model_versions.id` | Bắt buộc và chỉ có khi nguồn là MODEL |
| `source` | TEXT | Không | — | MODEL, REGEX hoặc FORM |
| `intent` | TEXT | Không | — | book, advise, alternative, clarify hoặc other |
| `latency_ms` | INTEGER | Không | — | Độ trễ mili giây không âm |
| `created_at` | TEXT | Không | — | Lúc ghi |

- Duy nhất `(conversation_id, turn_no)`

## 20 · `ai_feedback` — Phản hồi tùy chọn

| Cột | Kiểu | NULL | Khóa và mặc định | Ý nghĩa |
|---|---|---|---|---|
| `turn_id` | INTEGER | Không | PK · FK → `ai_turns.id` · CASCADE | Tối đa một phản hồi cho một lượt |
| `helpful` | INTEGER | Không | — | 1 hữu ích, 0 chưa hữu ích |
| `created_at` | TEXT | Không | — | Lúc phản hồi |
