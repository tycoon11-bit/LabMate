# LabMate · Từ bản demo đến bản dùng thử nội bộ

[Hồ sơ thiết kế sau Sprint 1](../design/README.md) có bảng đối chiếu 16 module, 26 use case, sơ đồ và thiết kế dữ liệu để dùng khi làm rõ backlog.

**Cập nhật ngày 30/12/2026.** Mục tiêu sản phẩm là cho phép sinh viên và giảng viên đặt phòng đúng điều kiện, quản lý xử lý đơn không trùng lịch, và người vận hành khôi phục được dữ liệu khi có sự cố.

**Sprint 1 đã triển khai sớm ngày 30/12/2026.** Xem [bằng chứng kiểm thử, cách chạy và bàn giao](SPRINT-01-REVIEW.md). Ngày 31/12 dự kiến Review cùng người dùng rồi lập kế hoạch Sprint 2.

## Cách dùng bộ tài liệu

1. [Quy trình và Definition of Done](WORKFLOW.md) quy định cách chọn việc, làm, kiểm tra, nhận phản hồi và cải tiến.
2. [Product Backlog](BACKLOG.md) xếp các kết quả người dùng cần theo thứ tự đề xuất. Một hạng mục có thể chạm nhiều module.
3. [Sprint 1](SPRINT-01.md) có mục tiêu, phạm vi, bảng công việc, kịch bản demo và tiêu chí nghiệm thu cụ thể.
4. Khi bắt đầu một việc, mở các spec liên quan bên dưới. Mỗi quy tắc và ca nghiệm thu có mã riêng để liên kết với test và thay đổi mã nguồn.

## Danh mục 16 module

| Đặc tả | Hiện trạng ngày 30/12 | Backlog |
|---|---|---|
| [M01 · Đăng nhập và quản lý phiên](modules/M01.md) | Bearer có thời hạn, còn cookie và CSRF | [PB-02](BACKLOG.md#pb-02), [PB-03](BACKLOG.md#pb-03), [PB-05](BACKLOG.md#pb-05), [PB-18](BACKLOG.md#pb-18) |
| [M02 · Quản lý tài khoản](modules/M02.md) | Đã cấp quản lý đầu tiên, chưa có CRUD tài khoản | [PB-03](BACKLOG.md#pb-03), [PB-10](BACKLOG.md#pb-10), [PB-18](BACKLOG.md#pb-18) |
| [M03 · Phân quyền](modules/M03.md) | Ba vai trò và lọc lịch tại API | [PB-04](BACKLOG.md#pb-04), [PB-10](BACKLOG.md#pb-10) |
| [M04 · Bảo vệ ứng dụng](modules/M04.md) | Đã có một số biện pháp, cần bổ sung | [PB-02](BACKLOG.md#pb-02), [PB-05](BACKLOG.md#pb-05), [PB-06](BACKLOG.md#pb-06), [PB-18](BACKLOG.md#pb-18) |
| [M05 · Phòng và thiết bị](modules/M05.md) | Có danh mục đọc, thiếu CRUD | [PB-12](BACKLOG.md#pb-12) |
| [M06 · Đặt và hủy phòng](modules/M06.md) | Đã có, cần kiểm thử đồng thời | [PB-08](BACKLOG.md#pb-08), [PB-12](BACKLOG.md#pb-12), [PB-17](BACKLOG.md#pb-17) |
| [M07 · Xử lý yêu cầu](modules/M07.md) | Đã có, cần kiểm thử đồng thời | [PB-08](BACKLOG.md#pb-08), [PB-12](BACKLOG.md#pb-12), [PB-13](BACKLOG.md#pb-13) |
| [M08 · Lịch và tìm phòng](modules/M08.md) | Lịch ngày theo quyền và gợi ý | [PB-04](BACKLOG.md#pb-04), [PB-12](BACKLOG.md#pb-12), [PB-17](BACKLOG.md#pb-17), [PB-19](BACKLOG.md#pb-19) |
| [M09 · Thông báo](modules/M09.md) | Có polling cho quản lý | [PB-13](BACKLOG.md#pb-13), [PB-19](BACKLOG.md#pb-19) |
| [M10 · Thống kê sử dụng phòng](modules/M10.md) | API đang trả 501 | [PB-14](BACKLOG.md#pb-14), [PB-19](BACKLOG.md#pb-19) |
| [M11 · Trợ lý đặt phòng](modules/M11.md) | Có NLP một câu, thiếu hội thoại | [PB-16](BACKLOG.md#pb-16), [PB-17](BACKLOG.md#pb-17) |
| [M12 · Huấn luyện và vận hành model](modules/M12.md) | V2 đã train 500/500 bước, chờ kiểm tra thủ công | [PB-15](BACKLOG.md#pb-15), [PB-16](BACKLOG.md#pb-16), [PB-17](BACKLOG.md#pb-17) |
| [M13 · Dữ liệu và khôi phục](modules/M13.md) | SQLite tách môi trường, chưa có backup tự động | [PB-01](BACKLOG.md#pb-01), [PB-03](BACKLOG.md#pb-03), [PB-07](BACKLOG.md#pb-07), [PB-20](BACKLOG.md#pb-20) |
| [M14 · Nhật ký thao tác](modules/M14.md) | Chưa có audit riêng | [PB-11](BACKLOG.md#pb-11) |
| [M15 · Giám sát vận hành](modules/M15.md) | Health tĩnh và console | [PB-09](BACKLOG.md#pb-09), [PB-20](BACKLOG.md#pb-20) |
| [M16 · Phát hành và cấu hình](modules/M16.md) | Đã tách cách chạy demo, chưa phát hành | [PB-01](BACKLOG.md#pb-01), [PB-06](BACKLOG.md#pb-06), [PB-09](BACKLOG.md#pb-09), [PB-20](BACKLOG.md#pb-20) |

## Phạm vi và quyết định

PB-01 đến PB-04 đã áp dụng phương án bên dưới trong nội bộ. Các quyết định từ PB-05 trở đi vẫn là dự kiến.

[Đặc tả hệ thống](../SYSTEM_SPECIFICATION.md) là mốc nghiệp vụ hiện có. Tài liệu mới mô tả đề xuất cho giai đoạn sau hackathon. Giữ React, Express và SQLite trong Sprint 1. Chia module theo trách nhiệm, tái sử dụng code hiện tại. Chưa cần tổ chức lại thư mục mã nguồn.

| Mốc | Quyết định cần chốt | Đề xuất để thảo luận |
|---|---|---|
| Trước PB-01, PB-02 | Phân biệt bản demo với bản triển khai, thay hành vi tự seed | Mặc định chạy an toàn, chỉ cho seed trên DB demo tách biệt |
| Trước PB-03 | Quản lý cấp mới có phải đổi mật khẩu lần đầu theo A-26 sửa đổi | Có, kể cả MANAGER mới. Giữ cách chạy demo để hồi quy |
| Trước PB-04 | Thay A-10 về trường hiển thị trên lịch | Người đặt xem giờ và trạng thái, quản lý xem chi tiết cần thiết |
| Trước PB-05, PB-10 | Chính sách phiên, người được cấp ADMIN và quyền duyệt | Chuyển cookie kèm CSRF. Tách quyền quản trị khỏi duyệt theo mặc định |
| Trước khi thử với dữ liệu thật | Hạ tầng, người phụ trách backup, phạm vi người thử | Thử staging bằng dữ liệu giả, diễn tập phục hồi rồi mới xem xét mở rộng |

Sau khi chốt, cập nhật FR, BR, giả định và test liên quan trước khi sửa hành vi. Quyết định nào còn mở thì giữ ở trạng thái đề xuất. Không suy ra rằng tài liệu này đã phê duyệt deploy.

**AI** giữ trạng thái [tạm dừng](../../ailog.md). Không nối lại train, chấm V2 hay làm Voice Chat trong Sprint 1. Theo dõi chất lượng theo [spec AI](../05_SPEC_FINE_TUNING_AI.md).
