# Sprint 1 · Khởi tạo sạch và xem lịch đúng quyền

[Danh mục](README.md) · [Product Backlog](BACKLOG.md) · [Definition of Done](WORKFLOW.md)

**Trạng thái** — Đã triển khai và kiểm thử kỹ thuật PB-01–04 ngày 30/12/2026 theo yêu cầu bắt đầu sớm. Chờ phản hồi của người dùng. Xem [bản bàn giao](SPRINT-01-REVIEW.md). Các mốc dưới đây là kế hoạch ban đầu.

**Sprint Goal** — Người vận hành khởi tạo được một bản LabMate nội bộ tách khỏi dữ liệu demo. Một sinh viên đặt phòng, quản lý duyệt và sinh viên khác thấy đúng giờ bận mà không thấy dữ liệu riêng của người đặt.

**Năng lực giả định** — Một người phát triển, 5 ngày làm việc × 5 giờ tập trung = 25 giờ. Chọn 17 giờ cho bốn hạng mục gồm cả kiểm thử từng phần, 4 giờ cho tích hợp, họp và tài liệu, 4 giờ dự phòng. Xác nhận lại trong Planning. Ngày làm việc tính theo lịch thực tế, chưa ấn định ngày kết thúc.

## Kế hoạch ngày 1 · Đã thực hiện sớm ngày 30/12

| Thứ tự | Thời lượng dự kiến | Việc cần làm | Đầu ra |
|---|---:|---|---|
| 1 | 30 phút | Sprint Planning. Chốt mục tiêu, sức làm việc, chính sách tách DB, đổi mật khẩu lần đầu và trường lịch được xem cùng người quyết định sản phẩm | Chốt các PB được chọn, ghi giả định và cập nhật A-10, A-26 cùng quy tắc demo liên quan nếu thay đổi được duyệt |
| 2 | 30 phút | Ghi trạng thái Git, kiểm tra tệp đang sửa và tệp chưa theo dõi, chạy lại test backend và build client | Mốc so sánh trước khi sửa, danh sách lỗi có sẵn nếu có |
| 3 | 60 phút | PB-01. Viết test với DB tạm có bản ghi đánh dấu, thử cấu hình thiếu, sai đường dẫn, staging và production giả lập | Test mô tả hành vi mong muốn và thất bại đúng lý do trên mã cũ |
| 4 | 120 phút | Tập trung kiểm tra môi trường và đường dẫn trước mọi thao tác mở hoặc ghi DB. Đồng bộ launcher, reset và seed | Các trường hợp nguy hiểm bị chặn, demo chủ động vẫn dùng được |
| 5 | 60 phút | Chạy test hồi quy và kiểm tra seed lặp lại trên DB demo tạm, tự review diff, ghi bằng chứng và cập nhật bảng | PB-01 có kết quả kiểm thử, ghi lại trở ngại cho ngày sau |

**Việc code đầu tiên** là test bảo vệ dữ liệu PB-01. Đọc [config.js](../../server/src/config.js), [seed.js](../../server/src/db/seed.js), [start.bat](../../start.bat) và [reset.bat](../../reset.bat). Không chạy reset trên DB đang sử dụng. Mọi thử nghiệm xóa và tạo lại dùng thư mục tạm riêng, kể cả khi mô phỏng production.

Lệnh kiểm tra mốc ban đầu từ thư mục gốc trên Windows, khi đã có dependencies.

```powershell
git status --short
npm.cmd --prefix server test
npm.cmd --prefix client run build
```

Mốc tham khảo ngày 30/12 là 71 test backend đạt và frontend build thành công. Sau khi thêm test, kiểm tra từng ca thất bại thay vì chỉ so tổng số. Đặc biệt lưu ý [llmParser.js](../../server/src/services/llmParser.js) đã được import nhưng chưa được Git theo dõi tại thời điểm rà soát. Không gộp các thay đổi ngoài phạm vi vào cùng một commit.

## Sprint Backlog dự kiến

| Mã và ước tính | Công việc nhỏ theo thứ tự | Tiêu chí trong spec | Trạng thái |
|---|---|---|---|
| [PB-01](BACKLOG.md#pb-01) · 4 giờ | Test DB đánh dấu → chặn trước khi mở tệp → đồng bộ start/reset → kiểm tra demo | [M13](modules/M13.md) AC1–2, [M16](modules/M16.md) AC1 | Đạt kiểm thử |
| [PB-02](BACKLOG.md#pb-02) · 3 giờ | Tách nguồn tài khoản mẫu khỏi client → bỏ log bí mật → build và kiểm tra tài nguyên → thử nhập tay | [M01](modules/M01.md) AC1, [M04](modules/M04.md) AC1 | Đạt kiểm thử |
| [PB-03](BACKLOG.md#pb-03) · 6 giờ | Test DB mới và chạy lại → tạo quản lý một lần → kiểm tra buộc đổi mật khẩu → ghi cách vận hành | [M02](modules/M02.md) AC1–2, [M01](modules/M01.md) AC2 | Đạt kiểm thử |
| [PB-04](BACKLOG.md#pb-04) · 4 giờ | Test phản hồi theo vai trò → lọc tại API → xử lý UI thiếu trường → chạy luồng đặt và duyệt | [M03](modules/M03.md) AC1–4, [M08](modules/M08.md) AC1 | Đạt kiểm thử |

## Ngày 2–5 · Dự báo để điều chỉnh tại Daily

- **Ngày 2** hoàn tất PB-02 rồi bắt đầu test và giao diện dòng lệnh PB-03.
- **Ngày 3** hoàn tất PB-03, kiểm tra tài khoản đầu tiên và trường hợp chạy lại. Chuẩn bị dữ liệu giả cho PB-04.
- **Ngày 4** hoàn tất PB-04. Kiểm tra cả API và giao diện người đặt, quản lý.
- **Ngày 5** kiểm tra tích hợp trên bản đã ghép, bổ sung bằng chứng DoD, Sprint Review rồi Retrospective. Dùng thời gian dự phòng để xử lý lỗi phát hiện trước Review.

Nếu thiếu thời gian, bỏ bớt tiện ích giao diện và cách điền mẫu ở bản demo trước. Giữ đủ kiểm tra dữ liệu và quyền. Nếu mục tiêu có nguy cơ không đạt, trao đổi lại phạm vi với người quyết định sản phẩm ngay trong Sprint.

## Kịch bản Sprint Review

Chuẩn bị hai môi trường tạm độc lập. Môi trường A là demo. Môi trường B mô phỏng bản triển khai với DB trống. Sau khi kiểm tra khởi tạo B, nạp riêng fixture kiểm thử gồm hai sinh viên và một phòng. Fixture không đi vào bản phát hành. Sprint 1 chưa có giao diện quản trị sinh viên và phòng.

1. Tạo bản ghi đánh dấu trong DB thử. Chứng minh lệnh seed sai đích bị chặn và bản ghi vẫn còn. Reset A hoạt động riêng.
2. Mở bản build B và kiểm tra gói JS không có thông tin demo. Khởi tạo quản lý một lần. Chạy lại bị từ chối và tài khoản ban đầu giữ nguyên.
3. Đăng nhập quản lý mới, thử API nghiệp vụ trước khi đổi mật khẩu và xác nhận 403. Đổi mật khẩu rồi truy cập thành công.
4. Sinh viên A gửi đơn cho ngày mai từ 09:00 đến 10:00. Quản lý thấy PENDING rồi duyệt. Sinh viên A thấy APPROVED trong mục của mình.
5. Sinh viên B thấy khung giờ bận. Kiểm tra phản hồi lịch không chứa họ tên, mục đích hay định danh đơn của A. Thử duyệt và hủy đơn của A với vai trò B phải nhận 403.
6. Thu phản hồi về cách cấp tài khoản và lượng thông tin trên lịch. Ghi mục đạt, chưa đạt và thay đổi thứ tự backlog.

## Theo dõi Sprint

| Loại ghi nhận | Thông tin cần điền khi làm |
|---|---|
| Planning | Người quyết định sản phẩm, ngày làm việc, số giờ, quyết định A-10 và A-26, PB đã chọn |
| Daily | Ngày, tiến độ tới Sprint Goal, trở ngại, việc tiếp theo |
| Review | Mã PB, bản build, test hoặc ảnh đã che thông tin, phản hồi, quyết định backlog |
| Retrospective | Một cải tiến, người phụ trách, cách đo ở Sprint sau |

**Giới hạn bản bàn giao** — Bản nội bộ dùng dữ liệu thử. HTTPS, chuyển đổi phiên, backup đã diễn tập và khả năng rollback thuộc các PB tiếp theo. Chưa triển khai Internet hoặc chạy AI trong Sprint này.
