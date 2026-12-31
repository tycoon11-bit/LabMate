# Product Backlog · LabMate

[Danh mục](README.md) · [Sprint 1](SPRINT-01.md) · [Quy trình](WORKFLOW.md)

Danh sách dưới đây được sắp theo thứ tự đề xuất để tạo bản dùng thử nội bộ. P0 là việc cần giải quyết trước khi xem xét mở truy cập Internet, P1 nâng chất lượng vận hành và nghiệp vụ, P2 mở rộng theo phản hồi. Ưu tiên có thể thay đổi sau Review. Mã PB giữ nguyên khi đổi thứ tự. PB-15 và PB-16 còn phụ thuộc quyết định của người dùng.

**Cập nhật ngày 30/12/2026** — [PB-01 đến PB-04 đã qua kiểm thử kỹ thuật](SPRINT-01-REVIEW.md). PB-05 đã có hết hạn và thu hồi các phiên cũ. Cookie, CSRF và chính sách đăng nhập lại còn chờ Sprint 2. Các mục sau cần refinement và ước lượng trước khi chọn. Cột phụ thuộc gồm cả điều kiện kỹ thuật và trình tự khuyến nghị. Hai việc độc lập có thể đổi thứ tự. Tiêu chí chấp nhận lấy từ phần tương ứng trong các spec được liên kết, riêng Sprint 1 có bảng đối chiếu [ngay trong Sprint Backlog](SPRINT-01.md).

## Các kết quả dự kiến

| Mốc | Phạm vi | Bằng chứng để Review |
|---|---|---|
| Bản nội bộ đầu tiên | PB-01–04 | Khởi tạo sạch, đăng nhập và đặt → duyệt → xem lịch đúng quyền |
| Bản staging có thể phục hồi | PB-05–09 | Phiên hết hạn, HTTPS, không duyệt trùng khi xử lý đồng thời, diễn tập restore và rollback |
| Quản trị và nghiệp vụ | PB-10–14 | Cấp và thu hồi quyền, truy vết thao tác, bảo trì phòng, thông báo và thống kê hoạt động |
| AI thử nghiệm | PB-15–17 | Người dùng xem V2, cho phép chấm riêng, kiểm tra ba luồng và phương án dự phòng |
| Mở rộng | PB-18–20 | Chia từng mục theo nhu cầu, bằng chứng đo tải và phản hồi người dùng |

Các mốc là dự báo. Trước mỗi Sprint, chọn một mục tiêu, tách các hạng mục lớn và ưu tiên kết quả tích hợp có thể trình diễn. Việc bật tính năng AI có thể tách khỏi phát hành web.

### PB-01

**P0 · Sprint 1 đạt kiểm thử · ước tính ban đầu 4 giờ** · [M13](modules/M13.md) · [M16](modules/M16.md)

Người vận hành chạy được demo mà không thể reset nhầm dữ liệu thật. Tách cấu hình và chặn seed sai môi trường. Kiểm tra cả start.bat, reset.bat và npm run seed.

Phụ thuộc đề xuất — —

### PB-02

**P0 · Sprint 1 đạt kiểm thử · ước tính ban đầu 3 giờ** · [M01](modules/M01.md) · [M04](modules/M04.md)

Người dùng bản triển khai thấy form đăng nhập sạch, không nhận tài khoản mẫu. Tách dữ liệu demo khỏi bundle và log, giữ đăng nhập thủ công.

Phụ thuộc đề xuất — —

### PB-03

**P0 · Sprint 1 đạt kiểm thử · ước tính ban đầu 6 giờ** · [M02](modules/M02.md) · [M01](modules/M01.md) · [M13](modules/M13.md)

Người vận hành cấp được tài khoản quản lý đầu tiên trên DB trống. Lệnh khởi tạo một lần, mật khẩu tạm riêng, bắt đổi lần đầu, không tự tạo lại khi khởi động.

Phụ thuộc đề xuất — [PB-01](#pb-01)

### PB-04

**P0 · Sprint 1 đạt kiểm thử · ước tính ban đầu 4 giờ** · [M03](modules/M03.md) · [M08](modules/M08.md)

Sinh viên xem được giờ bận mà không thấy thông tin riêng của người khác. Lọc dữ liệu lịch tại API và cập nhật UI theo vai trò. Kiểm tra lại luồng tạo → duyệt → xem lịch.

Phụ thuộc đề xuất — [PB-02](#pb-02), [PB-03](#pb-03)

### PB-05

**P0 · Product Backlog** · [M01](modules/M01.md) · [M04](modules/M04.md)

Người dùng có thể kết thúc phiên và thu hồi mọi phiên cũ khi đổi mật khẩu. Đổi cơ chế phiên ở cả client và server, kiểm tra hết hạn, CSRF và thu hồi.

Phụ thuộc đề xuất — [PB-02](#pb-02), [PB-03](#pb-03)

### PB-06

**P0 · Product Backlog** · [M04](modules/M04.md) · [M16](modules/M16.md)

Người dùng đăng nhập qua HTTPS với giới hạn thử sai. Kiểm soát truy cập, cấu hình proxy, header, giới hạn theo tài khoản và IP trên staging.

Phụ thuộc đề xuất — [PB-05](#pb-05)

### PB-07

**P0 · Product Backlog** · [M13](modules/M13.md)

Người vận hành nâng cấp schema và khôi phục được dữ liệu. Migration có phiên bản, sao lưu, thử phục hồi tách biệt, chốt phương án lưu trữ.

Phụ thuộc đề xuất — [PB-01](#pb-01)

### PB-08

**P0 · Product Backlog** · [M06](modules/M06.md) · [M07](modules/M07.md)

Người đặt và quản lý nhận kết quả nhất quán khi hai yêu cầu cùng được xử lý. Kiểm tra tranh chấp duyệt, hủy, từ chối và giới hạn đặt trên DB đích.

Phụ thuộc đề xuất — [PB-07](#pb-07)

### PB-09

**P0 · Product Backlog** · [M15](modules/M15.md) · [M16](modules/M16.md)

Người vận hành có thể phát hiện lỗi và quay lui bản staging. Build từ checkout sạch, readiness, cảnh báo và diễn tập rollback.

Phụ thuộc đề xuất — [PB-06](#pb-06), [PB-07](#pb-07), [PB-08](#pb-08)

### PB-10

**P1 · Product Backlog** · [M03](modules/M03.md) · [M02](modules/M02.md)

Quản trị viên cấp, khóa và phân quyền tài khoản theo phạm vi được duyệt. Chốt vai trò ADMIN, di chuyển schema, cấp quyền quản trị có kiểm soát, kiểm tra thu hồi phiên.

Phụ thuộc đề xuất — [PB-05](#pb-05), [PB-07](#pb-07)

### PB-11

**P1 · Product Backlog** · [M14](modules/M14.md)

Người có quyền kiểm tra lại được ai xử lý đơn, khi nào và kết quả gì. Ghi sự kiện cùng giao dịch, lọc theo quyền, kiểm tra dữ liệu nhạy cảm.

Phụ thuộc đề xuất — [PB-08](#pb-08), [PB-10](#pb-10)

### PB-12

**P1 · Product Backlog** · [M05](modules/M05.md) · [M08](modules/M08.md) · [M06](modules/M06.md) · [M07](modules/M07.md)

Quản lý thay đổi thiết bị và khóa giờ bảo trì mà không tạo lịch bất khả thi. Quản lý phòng, áp dụng cùng điều kiện tại xem, gợi ý, gửi và duyệt.

Phụ thuộc đề xuất — [PB-08](#pb-08), [PB-11](#pb-11)

### PB-13

**P1 · Product Backlog** · [M09](modules/M09.md) · [M07](modules/M07.md)

Người đặt nhận được kết quả duyệt kể cả sau khi đăng nhập lại. Thông báo trong ứng dụng, chống trùng, đã đọc, giới hạn theo người nhận.

Phụ thuộc đề xuất — [PB-11](#pb-11)

### PB-14

**P1 · Product Backlog** · [M10](modules/M10.md)

Quản lý so sánh tỷ lệ sử dụng thực tế theo phòng. Hoàn tất FR-08, đồng bộ API, biểu đồ và giới hạn khoảng ngày.

Phụ thuộc đề xuất — [PB-08](#pb-08)

### PB-15

**P1 · Product Backlog** · [M12](modules/M12.md)

Chủ sản phẩm kiểm tra thủ công adapter V2 trước khi đánh giá. Tiếp tục từ checkpoint khi được yêu cầu, xác nhận artifact, preview rồi chờ phản hồi.

Phụ thuộc đề xuất — Theo yêu cầu riêng

### PB-16

**P1 · Product Backlog** · [M12](modules/M12.md) · [M11](modules/M11.md)

Nhóm đánh giá được chất lượng và chọn cách bật AI an toàn. Sau khi người dùng cho phép, chấm dev, phát lại hội thoại và so sánh V1. Giữ test khóa.

Phụ thuộc đề xuất — [PB-15](#pb-15)

### PB-17

**P1 · Product Backlog** · [M11](modules/M11.md) · [M12](modules/M12.md) · [M06](modules/M06.md) · [M08](modules/M08.md)

Người đặt dùng bản nháp hội thoại, gợi ý thiết bị và lịch thay thế trên staging. Ba luồng có dữ liệu lịch thật, kiểm thử timeout, xung đột mới và quay về form.

Phụ thuộc đề xuất — [PB-12](#pb-12), [PB-16](#pb-16)

### PB-18

**P2 · Product Backlog** · [M02](modules/M02.md) · [M01](modules/M01.md) · [M04](modules/M04.md)

Người dùng khôi phục tài khoản và quản trị viên có thể cấp tài khoản theo đợt. Tách nhỏ việc khôi phục mật khẩu, import, SSO trường và MFA khi rõ chính sách.

Phụ thuộc đề xuất — [PB-10](#pb-10), [PB-11](#pb-11)

### PB-19

**P2 · Product Backlog** · [M08](modules/M08.md) · [M09](modules/M09.md) · [M10](modules/M10.md)

Người dùng theo dõi lịch dài ngày và nhận nhắc lịch theo lựa chọn. Tách lịch tuần, tháng, nhắc email và xuất báo cáo thành các story sau phản hồi.

Phụ thuộc đề xuất — [PB-12](#pb-12), [PB-13](#pb-13), [PB-14](#pb-14)

### PB-20

**P2 · Product Backlog** · [M13](modules/M13.md) · [M15](modules/M15.md) · [M16](modules/M16.md)

Nhóm vận hành có số liệu để quyết định mở rộng database. Đo tải, quyết định PostgreSQL theo số liệu và thử chuyển đổi, quay lui nếu cần.

Phụ thuộc đề xuất — [PB-09](#pb-09)

## Ghi nhận phản hồi

Sau Review, ghi ngày, vai trò người phản hồi, tình huống thực tế, ảnh hưởng, mã PB liên quan và quyết định ưu tiên. Nếu có yêu cầu mới, gán mã tiếp theo từ PB-21. Giữ lịch sử quyết định thay vì đổi nghĩa mã cũ.
