# LabMate · Hồ sơ thiết kế hệ thống

**30/12/2026 · Bản đề xuất V2 sau Sprint 1**

Ứng dụng hiện chạy schema V1 gồm 4 bảng. Thiết kế đích có 20 bảng và 26 use case cho 16 module. SQL V2 được thử trong bộ nhớ, chưa thay đổi website hoặc dữ liệu đang sử dụng.

[**Xem 13 sơ đồ trong trình duyệt**](index.html) · [**Bản PDF**](LabMate.pdf) · [**Tệp chỉnh sửa draw.io**](LabMate.drawio)

| Việc cần làm | Tài liệu nên mở |
|---|---|
| Trình bày cho người dùng | [PDF](LabMate.pdf) trang 01–03, 09–12. Trang 13 tổng hợp quan hệ dữ liệu |
| Rà soát quyền, luồng chính, ngoại lệ và nghiệm thu | [26 use case và 10 kịch bản](USE_CASES.md) |
| Kiểm tra thiết kế dữ liệu và phương án chuyển đổi | [Thiết kế cơ sở dữ liệu](DATABASE.md) · [Từ điển 106 cột](DICTIONARY.md) |
| Chạy thử độc lập | [Schema](database/schema.sql) · [Nhập V1](database/import-v1.sql) · [Quy tắc](database/rules.sql) · [Kiểm thử](database/verify.mjs) |
| Xác định phạm vi phát triển | [Sprint 1](../agile/SPRINT-01-REVIEW.md) · [Product Backlog](../agile/BACKLOG.md) · [Đặc tả hiện hành](../SYSTEM_SPECIFICATION.md) |

![Toàn cảnh dữ liệu V2](diagrams/13-erd-overview.svg)

## Cách đọc bộ sơ đồ

Mở `index.html` bằng trình duyệt ngay trong thư mục này. Mỗi hình có thể mở riêng để phóng to. Để chỉnh sửa, mở `LabMate.drawio` bằng diagrams.net và chọn trang. Các hình, dòng chữ và đoạn nối là phần tử chỉnh sửa riêng. Đường nối dùng tọa độ cố định, cần căn lại khi di chuyển bảng. Sau khi sửa, xuất lại SVG theo đúng tên và in lại PDF từ trang HTML. Các bản xuất không tự đồng bộ.

| Trang | Sơ đồ | Góc nhìn |
|---|---|---|
| 01 | [Từ yêu cầu đặt phòng đến lịch đã duyệt](diagrams/01-architecture.svg) | Các thành phần và ranh giới dữ liệu |
| 02 | [Đặt phòng và xử lý yêu cầu](diagrams/02-use-cases.svg) | Ba vai trò đang dùng và phần khôi phục dự kiến |
| 03 | [Mở rộng cho trợ lý AI và quản trị](diagrams/03-extensions.svg) | AI, quản trị, CLI và vận hành |
| 04 | [V1  /  Bốn bảng đang phục vụ ứng dụng](diagrams/04-erd-current.svg) | V1 theo schema ứng dụng |
| 05 | [V2  /  Tài khoản, phiên và quyền](diagrams/05-erd-identity.svg) | Tài khoản và kiểm soát truy cập |
| 06 | [V2  /  Phòng, thiết bị và đơn đặt](diagrams/06-erd-booking.svg) | Phòng, đơn, thiết bị và bảo trì |
| 07 | [V2  /  Sự kiện, thông báo và truy vết](diagrams/07-erd-history.svg) | Lịch sử và người nhận |
| 08 | [V2  /  Hội thoại, phiên bản AI và schema](diagrams/08-erd-ai.svg) | Phiên bản AI, hội thoại, migration |
| 09 | [Gửi một yêu cầu đặt phòng](diagrams/09-activity.svg) | Kiểm tra khi tạo đơn |
| 10 | [Vòng đời một đơn đặt phòng](diagrams/10-states.svg) | Chuyển trạng thái và điều kiện hủy |
| 11 | [Duyệt đơn trong một giao dịch](diagrams/11-sequence-approval.svg) | Giao dịch duyệt trong V2 |
| 12 | [Trợ lý AI chuyển yêu cầu thành bản nháp](diagrams/12-sequence-ai.svg) | AI, dự phòng và bước xác nhận |
| 13 | [V2  /  Toàn cảnh 20 bảng dữ liệu](diagrams/13-erd-overview.svg) | 20 bảng và 22 liên kết khóa ngoại |

## Đối chiếu với 16 module

| Module | Use case liên quan | Đầu việc hoặc giới hạn |
|---|---|---|
| [M01 · Xác thực](../agile/modules/M01.md) | 01, 12, 24 | Phiên hiện có. Cookie và CSRF thuộc PB-05 |
| [M02 · Tài khoản](../agile/modules/M02.md) | 14, 21, 24 | Đã có CLI tạo quản lý. Cấp ADMIN riêng ở PB-10 |
| [M03 · Phân quyền](../agile/modules/M03.md) | 02–08, 11, 21–23 | Kiểm tra vai trò và phạm vi dữ liệu |
| [M04 · Bảo mật](../agile/modules/M04.md) | 01, 12, 24, 26 | Giới hạn đăng nhập, HTTPS và bảo vệ phiên còn trong backlog |
| [M05 · Phòng](../agile/modules/M05.md) | 02, 09, 17–19 | Chuẩn hóa thiết bị, thêm bảo trì ở PB-12 |
| [M06 · Đặt phòng](../agile/modules/M06.md) | 03–05, 09, 15–17 | Một đường gửi đơn chung, kiểm tra trùng và hạn mức |
| [M07 · Duyệt](../agile/modules/M07.md) | 06–08, 11 | PB-08 cần kiểm thử cạnh tranh từ nhiều kết nối |
| [M08 · Lịch](../agile/modules/M08.md) | 02, 09, 16, 19 | Lọc thông tin cá nhân tại API |
| [M09 · Thông báo](../agile/modules/M09.md) | 06–08, 20 | PB-13 bổ sung hộp thư bền vững cho người đặt |
| [M10 · Thống kê](../agile/modules/M10.md) | 13 | API đang trả 501, chờ PB-14 |
| [M11 · Trợ lý](../agile/modules/M11.md) | 10, 15–17 | Đã có phân tích câu đơn. Hội thoại và gợi ý AI thuộc PB-17 |
| [M12 · Model](../agile/modules/M12.md) | 15–17, 23 | Tách huấn luyện, đánh giá và cho phép phát hành |
| [M13 · Dữ liệu](../agile/modules/M13.md) | 03, 07, 14, 25 | Sao lưu, chuyển đổi và khôi phục thử ở PB-07 |
| [M14 · Nhật ký](../agile/modules/M14.md) | 05, 07, 08, 18–23 | Truy vết thay đổi theo request_id |
| [M15 · Giám sát](../agile/modules/M15.md) | 22, 23, 26 | Đo lỗi và độ trễ, diễn tập cảnh báo |
| [M16 · Triển khai](../agile/modules/M16.md) | 14, 25, 26 | Giữ tách biệt demo, test, staging, production |

## Kiểm tra và bàn giao

Từ thư mục gốc, khi đã cài dependency của server, chạy `node docs/design/database/verify.mjs`. Kiểm thử chỉ tạo SQLite trong bộ nhớ. Không đổi DB_PATH, không chạy reset hay seed trên file thật.

Ưu tiên Sprint 2 theo backlog hiện hành. Giữ các thay đổi schema sau cơ chế sao lưu và khôi phục đã được thử. Trước khi tích hợp V2, cần chốt cách cấp ADMIN lần đầu, chính sách lưu dữ liệu và phạm vi triển khai theo từng PB. Giữ bước kiểm tra lại quyền, lịch và thời gian trên backend kể cả khi nhận dữ liệu từ AI.
