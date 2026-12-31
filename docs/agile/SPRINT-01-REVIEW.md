# Sprint 1 · Bàn giao kỹ thuật ngày 30/12/2026

Đã thực hiện sớm theo [sáu bước ưu tiên](SPRINT-01.md). Phạm vi PB-01 đến PB-04 đã kiểm thử trên máy phát triển. Người dùng chưa nghiệm thu. Chưa chạy deploy, tạo tài khoản thật hoặc thay đổi dữ liệu ở DB cũ.

## Kết quả theo thứ tự thực hiện

| Bước | Thay đổi đã kiểm tra | Bằng chứng |
|---|---|---|
| M13 + M16 | Tách demo, test, staging và production. Kiểm tra đường dẫn trước khi mở DB và nhãn SQLite trước khi tạo schema. Hai launcher từ chối chạy khi APP_ENV=production kể cả có đối số demo. | [Test cô lập dữ liệu](../../server/tests/databaseEnv.test.js) |
| M04 | Gỡ thông tin và nút đăng nhập mẫu, không in mật khẩu khi seed. | [Kiểm tra bản build](../../server/scripts/checkClientBuild.js) đạt cả 3 tệp tài nguyên |
| M01 | Mã phiên lưu dạng băm ở DB. Phiên hết hạn sau 30 phút không hoạt động hoặc 12 giờ tuyệt đối. Polling nền không gia hạn. Đổi mật khẩu thu hồi mọi token cũ và trả token mới cho trình duyệt vừa đổi. | [Vòng đời phiên](../../server/tests/sessionLifecycle.test.js) và [đổi mật khẩu](../../server/tests/changePassword.test.js) |
| M02 | Cấp MANAGER đầu tiên qua dòng lệnh, yêu cầu đổi mật khẩu. Hai lệnh đồng thời chỉ tạo một người. | [Test bootstrap](../../server/tests/bootstrapManager.test.js) |
| M03 | Giữ ba vai trò. Kiểm tra quyền ở API, không dựa vào quyền client gửi. Chặn duyệt, từ chối, xem lịch sử và hủy đơn của người khác trái quyền. | [Luồng xuyên suốt](../../server/tests/sprint1.int.test.js) |
| M08 | Lịch chung SV/GV chỉ có giờ và trạng thái từng đơn. Quản lý thấy thêm thông tin cần xử lý. Chủ đơn vẫn xem được chi tiết trong mục của mình. | [API lịch](../../server/src/services/roomService.js) và [giao diện](../../client/src/pages/SchedulePage.jsx) |

Mốc trước khi sửa là 71 test backend đạt. Sau khi sửa có 87/87 test đạt trong 13 tệp, gồm luồng với hai sinh viên, một giảng viên và một quản lý. Chrome chạy ẩn trên localhost với DB trong bộ nhớ đã hiển thị 6 khung giờ ở cả hai vai trò được thử. Sinh viên thấy giờ và trạng thái. Quản lý đã qua bước đổi mật khẩu lần đầu và thấy thêm tên, mục đích. Frontend build thành công, Vite còn cảnh báo tệp JS chính khoảng 1,21 MB.

## Cách chạy trên Windows

Chạy tại thư mục gốc bằng PowerShell với các dependency đã cài. Nếu thiếu, dùng `npm.cmd --prefix server ci` và `npm.cmd --prefix client ci`.

### Xem bản demo

Mở cửa sổ mới không đặt APP_ENV và DB_PATH. Chạy `.\start.bat demo` và nhập tay [tài khoản mẫu](../hackathon/DEMO.md). Lệnh không ghi vào `server/data/labmate.db` cũ. Dữ liệu demo mới ở `server/data/demo/labmate.db`. Lần khởi động sau giữ dữ liệu hiện có. Chỉ dùng `.\reset.bat demo` khi chủ động muốn xóa dữ liệu demo và phiên đăng nhập của nó.

### Khởi tạo bản staging nội bộ

Ví dụ dưới đây dành cho một DB staging mới trên ổ đĩa cục bộ. Chạy lệnh bootstrap một lần, nhập tên tài khoản, họ tên, email và mật khẩu tạm khi được hỏi. Không đưa mật khẩu vào đối số hoặc file cấu hình. Đóng tiến trình demo nếu cổng 3001 đang bận.

```powershell
$env:APP_ENV = 'staging'
$env:DB_PATH = Join-Path $env:LOCALAPPDATA 'LabMate\staging\labmate.db'
npm.cmd --prefix server run bootstrap:manager
if ($LASTEXITCODE -eq 0) { npm.cmd --prefix server start }
```

Lần chạy sau đặt lại hai biến rồi chỉ chạy `npm.cmd --prefix server start`. Mở PowerShell thứ hai ở thư mục gốc, chạy `npm.cmd --prefix client run dev` và truy cập địa chỉ Vite hiển thị. Backend chỉ nghe trên 127.0.0.1. Nếu đổi PORT, đặt cùng giá trị ở cả hai cửa sổ.

DB staging lúc đầu chỉ có quản lý. Demo dữ liệu đặt phòng sử dụng chế độ demo riêng. Không seed vào staging. Production cần DB_PATH tuyệt đối khác, nằm ngoài server/data. Tệp đã có schema nhưng chưa có nhãn môi trường sẽ bị từ chối. Sao lưu và lập kế hoạch chuyển đổi riêng cho DB cũ, không gắn nhãn thủ công để bỏ qua kiểm tra.

### Kiểm thử lại

```powershell
npm.cmd --prefix server test
npm.cmd --prefix client run build
npm.cmd --prefix server run check:client
```

## Bàn giao Sprint 2

- Xem lại chính sách hiển thị lịch, thời hạn phiên và quy trình cấp tài khoản với người dùng. Chưa ghi nhận phản hồi trực tiếp.
- Ưu tiên PB-05 còn lại. Bearer vẫn lưu trong localStorage. Khi chuyển cookie HttpOnly, Secure và SameSite, cần xử lý CSRF đồng thời và chốt hành vi đăng nhập lại sau khi đổi mật khẩu.
- Xếp PB-06 đến PB-09 theo năng lực thực tế, gồm HTTPS, giới hạn truy cập, migration, backup và phục hồi, kiểm tra đồng thời, cảnh báo và rollback. Chưa mở public.
- Cải tiến đề xuất cho Retrospective là đưa kiểm tra bản build và luồng PB-04 vào CI trước phát hành. Đo bằng một lượt chạy thành công trên checkout sạch.
- CRUD người dùng và vai trò ADMIN thuộc PB-10. V2 vẫn tạm dừng. Không tự động train, đánh giá hay triển khai Voice Chat.
