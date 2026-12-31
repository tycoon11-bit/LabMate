# DEMO – LabMate (3 phút)

Từ Sprint 1, dùng cửa sổ mới không có APP_ENV hay DB_PATH của staging hoặc production. Nhập tay tài khoản demo. [Hướng dẫn vận hành](../agile/SPRINT-01-REVIEW.md).

## Tài khoản mẫu

Chỉ dùng với dữ liệu demo cục bộ. [Quay lại hướng dẫn chạy](../../README.md).

| Vai trò | Email | Mật khẩu ban đầu |
|---|---|---|
| Sinh viên | `an.nv@gmail.com`, `binh.tt@gmail.com`, `dung@gmail.com` | `sinhvien@fpt` |
| Giảng viên | `anbd2@gmail.com` | `adbd2@gv.fpt.edu` |
| Giảng viên | `minh.lv@gmail.com` | `minhlv@gv.fpt.edu` |
| Quản lý lab | `ql.lan` | `123456` |

Sinh viên và giảng viên phải đổi mật khẩu ở lần đăng nhập đầu: mật khẩu mới 8-50 ký tự, có chữ và số.

## Chuẩn bị trình duyệt

Cần 2 cửa sổ trình duyệt:
- **[QL]** cửa sổ thường, đăng nhập quản lý lab.
- **[SV]** cửa sổ **ẩn danh** (Ctrl+Shift+N), dùng cho sinh viên. Hai cửa sổ thường dùng chung phiên đăng nhập nên cửa sổ thứ hai bắt buộc là ẩn danh.

## Chuẩn bị (trước giờ demo 5 phút)

| # | Thao tác | Nếu hỏng thì làm gì |
|---|---|---|
| C1 | Đóng mọi cửa sổ CMD cũ, chạy `start.bat demo` | Cửa sổ API báo `EADDRINUSE` thì vẫn còn server cũ: đóng hết cửa sổ CMD và node rồi chạy lại. Trình duyệt không tự mở thì vào http://localhost:5173 |
| C2 | (Tùy chọn) chạy `test.bat` để trình bày kết quả kiểm thử hiện tại | Nếu có lỗi, ghi lại tên test để kiểm tra |
| C3 | **[SV]** đăng nhập `an.nv@gmail.com` / `sinhvien@fpt`, đổi mật khẩu thành `Labmate2026`, rồi Đăng xuất | Báo "Sai tài khoản…": đã đổi mật khẩu từ lần trước, chạy `reset.bat demo` rồi làm lại |
| C4 | **[SV]** làm như C3 với `binh.tt@gmail.com` (mật khẩu mới `Labmate2026`) | Như C3 |
| C5 | **[QL]** đăng nhập `ql.lan` / `123456`, để ở trang **Chờ duyệt**, bấm vào trang 1 lần (để trình duyệt cho phép âm báo) | Không nghe âm báo: kiểm tra loa và tab không bị tắt tiếng; thông báo góc phải vẫn hiện |

Cần làm lại từ đầu thì chạy `reset.bat demo` (server không cần tắt), rồi làm lại C3-C5.

## Kịch bản demo

| # | Cửa sổ | Thao tác | Kết quả mong đợi | Nếu hỏng thì làm gì |
|---|---|---|---|---|
| 1 | SV | Đăng nhập `an.nv@gmail.com` / `Labmate2026` → Lịch phòng → bấm **›** sang ngày mai | Dòng thời gian 5 phòng; P1 trống buổi sáng | Bị bắt đổi mật khẩu: chưa làm C3, đổi luôn sang `Labmate2026` |
| 2 | SV | Bấm **Đặt** ở dòng P1 → Từ 08:00, Đến 10:00, Sĩ số 30, Mục đích "Ôn thi CCNA" → **Gửi yêu cầu** | Thông báo "Đã gửi yêu cầu P1 08:00-10:00, chờ quản lý duyệt" | Báo trùng lịch: dữ liệu cũ, chạy `reset.bat demo` rồi làm lại từ C3 |
| 3 | QL | Chờ khoảng 5 giây | Thông báo góc phải trên + âm báo; yêu cầu của An nằm đầu bảng, có nhãn **Mới** | Chưa thấy sau 10 giây: bấm **Tải lại** |
| 4 | QL | Bấm **Duyệt** → xác nhận | "Đã duyệt P1 08:00-10:00 cho Nguyễn Văn An" | Báo "đã được xử lý": bấm Tải lại |
| 5 | SV | Mở **Yêu cầu của tôi** | Trạng thái **Đã duyệt**, tên "Phạm Thị Lan" và thời điểm duyệt | Chưa đổi: bấm Tải lại |
| 6 | SV | Đăng xuất → đăng nhập `binh.tt@gmail.com` / `Labmate2026` → ngày mai → **Đặt** P1, 09:00-11:00, sĩ số 20, mục đích "Họp nhóm" → Gửi | **Bị từ chối ngay**: "Phòng P1 đã được duyệt 08:00-10:00 ngày …. Vui lòng chọn giờ khác." (luồng chính của đề) | Lại gửi được: bước 4 chưa duyệt, quay lại duyệt |
| 7 | SV | Đóng form → ô **✨ Đặt nhanh** gõ `Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu` → **Phân tích** | Hiện các nhãn ngày, 08:00-10:00, 30 người, Máy chiếu; danh sách phòng với **P3 "Phù hợp nhất"** | Gõ sai: bấm câu mẫu ngay dưới ô (câu đầu tiên) |
| 8 | SV | Bấm **Chọn P3** → nhập Mục đích "Seminar nhóm nghiên cứu" → Gửi | Gửi thành công | Báo thiếu mục đích: nhập vào ô Mục đích |
| 9 | QL | Ở Chờ duyệt, tìm dòng **TS. Lê Văn Minh – P3, ngày mai 13:00-15:00** (cột Trùng giờ: "1 yêu cầu chờ") → **Duyệt** | "Tự động từ chối 1 yêu cầu trùng giờ (**Ưu tiên lịch giảng dạy**)" | Không thấy dòng đó: dữ liệu đã bị dùng, chạy `reset.bat demo` (demo lại từ đầu) |
| 10 | QL | Bấm **Từ chối** ở yêu cầu P3 của Bình (bước 8) → chọn nhanh "Phòng đang bảo trì thiết bị" → **Gửi từ chối** | "Đã từ chối yêu cầu…" | Nút bị mờ: lý do cần ≥ 5 ký tự |
| 11 | QL | Mở **Lịch sử xử lý** → chọn **Đã từ chối** | Thấy yêu cầu của SV Lê Hoàng Dũng (lý do "Ưu tiên lịch giảng dạy") và của Bình (lý do bảo trì) | Bấm Tải lại |
| 12 | SV | (Bình) mở **Yêu cầu của tôi** | Thông báo "Yêu cầu bị từ chối · Lý do: Phòng đang bảo trì thiết bị"; bảng hiện lý do màu đỏ | Bấm Tải lại |

**Nếu còn thời gian (mỗi mục khoảng 15 giây):**
- **Quy tắc 1 người 1 phòng (BR-13):** Bình đặt P2 ngày mai 10:00-11:00, sau đó đặt P4 cùng giờ → bị chặn "Mỗi người chỉ được đặt 1 phòng trong cùng một khung giờ".
- **Bảo mật:** đăng nhập `dung@gmail.com` / `sinhvien@fpt` → bị bắt đổi mật khẩu trước khi dùng; nút **⚙ Cài đặt** xem thông tin cá nhân và đổi mật khẩu.

## Yêu cầu bất ngờ của BTC

Các quy tắc gom ở `server/src/config.js` (giờ mở cửa 07-21, bước 30 phút, tối đa 3 giờ/lần, tối đa 5 yêu cầu/ngày, đặt trước tối đa 30 ngày) và `server/src/services/bookingService.js`.

1. Sửa con số trong `config.js` hoặc thêm quy tắc trong `bookingService.js`.
2. Chạy `test.bat`.
3. Đóng cửa sổ "LabMate API" rồi chạy `cd server && npm start`. **Server không tự nạp lại code.**
4. Thông báo lỗi tự lấy con số mới từ config, không phải sửa giao diện.

## Không nên demo

- **Thống kê (FR-08)**: chưa làm, menu đã ẩn.
- Câu tự nhiên ngoài các mẫu đã hỗ trợ, ví dụ "sáng thứ 5" mà không có giờ: hệ thống sẽ báo thiếu trường.
