# Thiết kế cơ sở dữ liệu LabMate V2

[Hồ sơ](README.md) · [ERD 20 bảng](diagrams/13-erd-overview.svg) · [Từ điển 106 cột](DICTIONARY.md) · [Đặc tả sử dụng](USE_CASES.md)

**Trạng thái ngày 30/12/2026** · Đây là thiết kế đích có SQL chạy thử độc lập. Website vẫn sử dụng [schema V1](../../server/src/db/schema.sql) và [trình khởi tạo V1](../../server/src/db/connection.js). Chưa trỏ ứng dụng hoặc chuyển dữ liệu thật sang V2.

## 1. Quyết định kiến trúc

Giữ SQLite cho giai đoạn một máy chủ của [M13](../agile/modules/M13.md). Mẫu SQL dùng cùng thư viện better-sqlite3 với backend, bảng STRICT và các giao dịch ghi ngắn. Chỉ xem xét PostgreSQL theo PB-20 sau khi có số đo số người ghi đồng thời, thời gian chờ khóa, tỷ lệ lỗi và nhu cầu chạy nhiều máy chủ. Mô hình logic tách khỏi quyết định hệ quản trị.

| Vấn đề ở V1 | Lựa chọn V2 | Tác động khi tích hợp |
|---|---|---|
| Bốn bảng lưu tài khoản, phiên, phòng, đơn | 20 bảng gồm cả quan hệ ghép, danh mục và bảng phiên bản | Có thể phát triển từng nhóm theo backlog. DDL mẫu tạo toàn bộ để kiểm tra quan hệ |
| Vai trò cố định ở users | Một vai trò cho mỗi người, nhiều quyền qua role_permissions | API kiểm tra quyền và phạm vi bản ghi. ADMIN không tự có quyền duyệt |
| Phiên có token băm và last_seen_ms | Lưu token_hash, thời điểm hoạt động và hết hạn UTC | Không sao chép phiên cũ. Sau chuyển đổi mọi người đăng nhập lại |
| Thiết bị là JSON trong rooms | equipment và room_equipment, có khóa ngoại và khóa ghép | Repository ghép lại mảng mã thiết bị để giữ giao diện cũ |
| Chỉ biết trạng thái hiện tại | bookings giữ kết quả mới nhất, booking_events giữ chuyển đổi, audit_logs nối thao tác theo request_id | Một lần duyệt có thể ảnh hưởng nhiều đơn, mỗi đơn có sự kiện riêng |
| Người đặt cần thấy kết quả sau khi đóng web | notifications tham chiếu sự kiện và chủ đơn | Lấy mã đơn, loại, thời gian, lý do từ sự kiện, tránh chép lặp |
| Cần biết phiên bản AI đã phục vụ | Phiên bản model, hội thoại, từng lượt và phản hồi | Đầu vào thô và nháp nằm ngoài DB nghiệp vụ. Không dùng log làm tập huấn luyện mặc định |

## 2. Mô hình quan hệ

![ERD tổng hợp 20 bảng](diagrams/13-erd-overview.svg)

| Nhóm | Bảng | Quy tắc chính |
|---|---|---|
| [Định danh · 7](diagrams/05-erd-identity.svg) | roles, permissions, role_permissions, users, sessions, password_reset_tokens, login_attempts | Vai trò và quyền là N–N. Một người có nhiều phiên. Lần đăng nhập sai có thể chưa biết user_id |
| [Tài nguyên · 4](diagrams/06-erd-booking.svg) | rooms, equipment, room_equipment, room_maintenance | Phòng và thiết bị là N–N. Mỗi khoảng bảo trì có đúng một phòng và người tạo |
| [Giao dịch · 4](diagrams/07-erd-history.svg) | bookings, booking_events, notifications, audit_logs | Một đơn có đúng một phòng, một chủ, tối đa một người quyết định. Một sự kiện có tối đa một thông báo cho mỗi người nhận |
| [AI · 4](diagrams/08-erd-ai.svg) | ai_model_versions, ai_conversations, ai_turns, ai_feedback | Một hội thoại có nhiều lượt, mỗi lượt tối đa một phản hồi. Lượt MODEL tham chiếu đúng một phiên bản |
| [Cấu trúc · 1](diagrams/08-erd-ai.svg) | schema_migrations | Ghi phiên bản cấu trúc độc lập với phiên bản model và nhãn môi trường |

Mũi tên ERD đi từ khóa ngoại đến bảng cha. Trừ ai_feedback.turn_id, mỗi dòng phía cha có thể được tham chiếu bởi 0 đến nhiều dòng con theo từng liên kết. PK là khóa chính, FK là khóa ngoại, PF vừa là thành phần khóa chính vừa là khóa ngoại, U là duy nhất, dấu hỏi cho phép NULL. Các hình chi tiết chỉ lặp lại trường cần tham chiếu của bảng đã trình bày ở trang khác.

**Lịch và thời gian.** Ngày đặt dùng YYYY-MM-DD theo Asia/Ho_Chi_Minh, phút tính từ 00:00 cùng ngày. Ví dụ 09:30 lưu 570. Các cột kết thúc bằng _at dùng chuỗi UTC thống nhất dạng `2026-12-30T02:30:00.000Z`. Service chuẩn hóa và kiểm tra định dạng trước khi ghi để phép so sánh chuỗi đúng theo thời gian. Trigger đổi trạng thái phòng dùng UTC+7. Khi mở rộng sang múi giờ khác phải thay đồng bộ logic này.

## 3. Điều kiện đặt và duyệt

Hai khoảng nửa mở [s₁, e₁) và [s₂, e₂) giao nhau nếu **s₁ < e₂ và e₁ > s₂**. Xét cùng ngày, cùng phòng với lịch phòng. Xét cùng ngày, cùng người trên mọi phòng với lịch cá nhân.

| Điều kiện | API / dịch vụ | SQL V2 |
|---|---|---|
| BR-01 · 07:00–21:00, bội 30 phút, thời lượng 30–180 phút | Kiểm tra định dạng, chọn thông báo lỗi | CHECK ngày hợp lệ và phút trong miền |
| BR-02 · Bắt đầu sau thời điểm hiện tại, đặt tối đa đến hôm nay + 30 ngày | Đọc giờ máy chủ tại giao dịch, không tin giờ client | Lưu ngày, phút. Cho phép nhập hồ sơ quá khứ khi chuyển đổi |
| BR-03 · 1–200 người, không vượt sức chứa. Mục đích 3–200 ký tự | Chuẩn hóa chuỗi, kiểm tra số nguyên | CHECK và trigger kiểm tra phòng |
| BR-04, 05 · Trùng APPROVED chặn, PENDING của người khác chỉ cảnh báo | Đếm đơn khác, trả pendingOverlapCount | Chặn giao lịch đã duyệt khi tạo và duyệt |
| BR-06, 07, 09 · Chỉ quản lý ra quyết định | Kiểm tra danh tính, đơn còn chờ, duyệt trước giờ. Lý do thủ công 5–200 ký tự | Kiểm tra vai trò, trạng thái, lý do. Tự từ chối đơn giao giờ khi duyệt |
| BR-08 · Chờ duyệt từ hôm nay, mới nhất lên đầu | Xếp created_at rồi id giảm dần | Chỉ mục bookings_queue hỗ trợ truy vấn |
| BR-11, 12 · Phạm vi và hủy | Xác minh chủ đơn, trước giờ bắt đầu, trả đúng trường theo người xem | Khóa cột cốt lõi, giữ thông tin duyệt khi hủy |
| BR-13, 14 · Không trùng lịch cá nhân, tối đa 5 lượt còn hiệu lực mỗi ngày | Chỉ tính PENDING và APPROVED | Trigger kiểm tra trong lúc ghi |
| PB-12 · Phòng, thiết bị và bảo trì | Kiểm tra quản lý, danh mục, hiển thị đơn bị ảnh hưởng | Chặn đặt khi phòng ngừng hoạt động, bảo trì hoặc giảm sức chứa xung đột |

**Ví dụ kiểm tra biên.** Đơn A của sinh viên với P1 từ 09:00 đến 11:00. Đơn B của giảng viên với P1 từ 10:00 đến 12:00. Cả hai có thể chờ. Nếu duyệt B, A chuyển REJECTED với lý do “Ưu tiên lịch giảng dạy”. Nếu duyệt A, B bị từ chối với lý do “Trùng lịch đã duyệt”. Đơn C của người khác từ 12:00 đến 13:00 không bị ảnh hưởng. Khi hủy B không tự khôi phục A.

## 4. Ranh giới giao dịch

### Tạo đơn · UC03

1. Xác thực phiên, quyền booking.own và cấu trúc đầu vào. Đọc user_id từ phiên.
2. Mở `BEGIN IMMEDIATE`. Kiểm tra lại thời gian, trạng thái phòng, lịch và giới hạn. Tạo PENDING. Trigger tạo sự kiện CREATED.
3. Lấy số đơn PENDING khác giao giờ, ghi nhật ký nếu áp dụng, hoàn tất giao dịch rồi trả kết quả. Nếu mất phản hồi sau khi ghi, tải UC04 trước khi gửi lại.

### Duyệt hoặc từ chối · UC07, UC08

1. Mở giao dịch ghi, kiểm tra lại người thao tác, quyền booking.decide và trạng thái. Với duyệt, kiểm tra giờ và các đơn giao nhau. Lấy mốc id sự kiện lớn nhất trong giao dịch.
2. Cập nhật đúng một đơn theo id và trạng thái PENDING. Không có hàng nào thay đổi thì hoàn tác và trả lỗi trạng thái.
3. Trigger booking_decided tạo sự kiện, thông báo và xử lý từng đơn trùng. Với V2 phải bỏ vòng lặp tự từ chối trong [bookingService V1](../../server/src/services/bookingService.js) khi chuyển backend. Không thực thi cả hai cơ chế.
4. Đọc các sự kiện có id lớn hơn mốc trong cùng giao dịch ghi độc quyền với các tác vụ ghi khác. Ghi một audit cho mỗi đơn bị tác động, cùng request_id. Nếu có bất kỳ lỗi nào, kể cả lỗi audit, thực hiện ROLLBACK cho toàn bộ giao dịch.
5. COMMIT trước khi phản hồi. Khi hai yêu cầu cạnh tranh, yêu cầu sau đọc trạng thái mới. Nếu hết thời gian chờ khóa, báo bận để tải lại. Không gọi model hay dịch vụ mạng trong giao dịch.

### Hủy, bảo trì và phiên

- **UC05** · Chỉ chủ đơn hủy trước giờ bắt đầu. Ghi cancelled_at và giữ decided_by, decided_at nếu đã duyệt. Cột cancelled_at có thể trống cho hồ sơ cũ. Trigger yêu cầu thời điểm hủy với thay đổi mới.
- **UC18–19** · Thay thiết bị hoặc khoảng bảo trì cùng nhật ký trong một lần ghi. Chặn bảo trì giao đơn đang chờ hoặc đã duyệt. Thay đổi khoảng bằng xóa và tạo lại trong cùng giao dịch để có thể hoàn tác.
- **UC12, UC21, UC24** · Đổi mật khẩu, đổi vai trò hay trạng thái tài khoản thu hồi phiên và mã khôi phục qua trigger. Khi đổi mật khẩu thành công, cấp phiên mới sau bước thu hồi. Kiểm tra mã khôi phục còn hiệu lực trong chính giao dịch đổi mật khẩu.
- **UC15–17** · Ràng buộc hội thoại với tài khoản và phiên ở bộ nhớ tạm phía server. Khóa ghép conversation_id, turn_no chặn số lượt trùng. Kiểm tra phiên bản dự kiến trước khi cập nhật nháp. Mất nháp khi dịch vụ khởi động lại thì thông báo và cho nhập lại. Không suy diễn nháp từ ai_turns.

**Phân công kiểm tra.** Trigger xác minh mã tài khoản được ghi và các bất biến dữ liệu. Service vẫn phải xác minh người gọi thực sự, kiểm soát quyền cấp trường, chuẩn hóa dữ liệu, chống gửi lặp, xử lý lỗi và tạo audit. Vai trò nghiệp vụ trong trigger là giới hạn cố định của thiết kế này. Nếu cho phép cấp quyền chéo, phải xem lại trigger và các kiểm thử cùng lúc.

## 5. Truy vấn quan trọng

| Nhu cầu | Đường truy vấn | Lưu ý |
|---|---|---|
| Lịch theo ngày | bookings_calendar, rooms và maintenance_slot | Chỉ trả start, end, status cho người đặt trên lịch chung |
| Kiểm tra giao giờ | bookings_slot với room_id, date, status và biên thời gian | Không dùng UNIQUE(room_id, date, start_min) vì hai đơn khác giờ bắt đầu vẫn có thể giao nhau |
| Lịch cá nhân và hạn mức | bookings_owner_day | Đếm theo người và ngày, bỏ CANCELLED và REJECTED |
| Tra thiết bị | equipment_lookup, khóa ghép room_equipment | Lọc đủ mọi thiết bị bắt buộc, xử lý riêng khi danh sách rỗng |
| Lịch sử và hộp thư | events_booking, inbox và UNIQUE(event_id,user_id) | Ràng buộc người nhận ở cả thao tác đọc và đánh dấu |
| Truy vết | audit_object, audit_trace | entity_type và entity_id do API kiểm soát, không phải FK đa bảng |
| Phát hành model | one_active_model, chỉ mục duy nhất có điều kiện | Có thể có 0 hoặc 1 bản ACTIVE. Mã băm phải đối chiếu với tệp thực trước khi bật |

Đây là lựa chọn chỉ mục theo truy vấn dự kiến. Cần đo EXPLAIN QUERY PLAN và thời gian phản hồi trên dữ liệu đại diện trước khi quyết định bổ sung hoặc loại bỏ chỉ mục.

## 6. Chuyển đổi và quay lui

### Chạy kiểm tra cô lập

Từ thư mục gốc sau khi cài dependency cho server, chạy

```powershell
node docs/design/database/verify.mjs
```

[verify.mjs](database/verify.mjs) tạo nguồn và đích trong bộ nhớ. Dữ liệu mẫu được tạo theo ngày cố định. Bộ kiểm thử đối chiếu 7 tài khoản, 5 phòng, 71 đơn, liên kết thiết bị, trạng thái và quyết định. Có thử dữ liệu thiết bị lạ, lịch bị trùng, hoàn tác, hạn mức, bảo trì, nhật ký, thông báo và vòng đời dữ liệu AI. Bộ kiểm thử không kết nối DB localhost.

### Thứ tự dự kiến cho PB-07

1. **Kiểm kê** · Chốt phiên bản ứng dụng, file, môi trường, application_id và quyền truy cập. Tạo bản sao nhất quán bằng cơ chế sao lưu SQLite, kể cả khi đang dùng WAL. Xác minh khả năng khôi phục trên đường dẫn riêng. Không sao chép riêng file chính khi còn thay đổi trong WAL.
2. **Tạo đích trống** · Mở file mới đã kiểm tra nhãn môi trường. Chạy [schema.sql](database/schema.sql). Thiết lập foreign_keys và recursive_triggers trên từng kết nối. Công cụ triển khai chịu trách nhiệm nhãn môi trường, WAL và giới hạn chờ khóa. DDL mẫu chưa gán application_id.
3. **Chuyển bản sao** · Với nguồn V1, gắn bản sao chỉ đọc tên legacy từ công cụ migration rồi chạy [import-v1.sql](database/import-v1.sql). Giữ ID, hash mật khẩu, vai trò, cờ đổi mật khẩu và thông tin quyết định. Chuẩn hóa JSON thiết bị. Chỉ đánh dấu IMPORTED ở thời điểm nhập. Không tạo lại lịch sử thiếu, không gửi thông báo cũ. Bỏ bước nhập nếu cài mới.
4. **Kiểm tra trước khi cho ghi** · Nếu bất kỳ câu lệnh nào lỗi, rollback giao dịch đang mở và loại bản đích đó khỏi kế hoạch chuyển đổi. Đối chiếu hai chiều các cột V1, số lượng từng trạng thái theo ngày và phòng, mã thiết bị, tên đăng nhập hay email trùng sau chuẩn hóa. Không tự sửa dữ liệu mơ hồ. Chạy [rules.sql](database/rules.sql) sau nhập. Kiểm tra schema_migrations có 1 và 2, foreign_key_check rỗng và integrity_check trả ok.
5. **Tích hợp staging** · Cập nhật repository phiên, phòng, thiết bị, quản lý quyền và ghi sự kiện. Cập nhật cơ chế khởi tạo, bootstrap, migration và kiểm tra môi trường. Thử nhiều kết nối cạnh tranh, đăng nhập, duyệt, hủy, thống kê và kiểm soát trường riêng tư. Không dùng seed V1 cho đích V2.
6. **Chuyển phiên bản** · Sau khi kiểm thử và duyệt, tạm ngưng ghi, lấy bản sao cuối, lặp lại các bước trên với đích mới, kiểm tra chênh lệch và chuyển đồng thời app cùng DB. Bắt buộc đăng nhập lại. Giữ bản V1 chỉ đọc trong thời gian quay lui đã thống nhất.
7. **Quay lui** · Nếu chưa mở ghi V2, khôi phục cặp app và DB V1 đã xác minh. Nếu V2 đã phát sinh giao dịch, dừng ghi, bảo toàn cả hai bản, đối chiếu và chuyển bù những thay đổi hợp lệ trước khi mở lại. Chưa có script tự động chuyển ngược sang V1.

Các tệp SQL là ba bước một lần, chưa phải trình nâng cấp tự động có thể chạy lặp. Phiên bản schema 1 và 2 trong đích lần lượt chỉ bước tạo cấu trúc và gắn quy tắc. Số phiên bản này độc lập với tên thiết kế V1/V2.

## 7. Vòng đời và giới hạn dữ liệu

- **Danh tính** · Khóa tài khoản thay vì xóa người có lịch sử. Không lưu token rõ, mật khẩu rõ hay địa chỉ mạng thô trong bảng thử đăng nhập. Dọn phiên và mã khôi phục hết hạn bằng tác vụ định kỳ.
- **Đơn và nhật ký** · API nghiệp vụ không được sửa hay xóa lịch sử. Trigger chặn thay đổi trực tiếp với bản ghi audit và sự kiện đã có. Trước vận hành cần chốt chính sách lưu, lưu trữ dài hạn và quy trình xử lý dữ liệu cá nhân.
- **AI** · Xóa hội thoại hết hạn kéo theo lượt và phản hồi. Phiên bản model được giữ để truy vết. Chưa có tác vụ dọn tự động trong ứng dụng. Cần chốt thời gian lưu cùng đơn vị vận hành.
- **Phạm vi chưa kiểm chứng** · Chưa chạy migration trên dữ liệu thật, chưa thử tải nhiều tiến trình, chưa xác minh hành vi với nguồn V1 cũ thiếu các cột Sprint 1. Mẫu import yêu cầu cấu trúc V1 hiện tại.
