# PLAN (phút từ giờ bắt đầu)

## 0-3
- [ ] Điền [BRIEF.md](BRIEF.md) (giờ bắt đầu/kết thúc, đề, tiêu chí, ràng buộc)

## 3-10 – GĐ1
- [x] docs/01_BAI_TOAN.md (Who/What/Why, FR, NFR)
- [x] Tóm tắt 3 dòng, chờ xác nhận

## 10-17 – GĐ2
- [x] docs/02_NGHIEP_VU.md (ai làm, bước, trạng thái, điều kiện, BR)
- [x] Tóm tắt 3 dòng, chờ xác nhận

## 17-25 – GĐ3
- [x] docs/03_THIET_KE.md (kiến trúc, CSDL, module)
- [x] Tóm tắt 3 dòng, chờ xác nhận

## 25-32 – GĐ4
- [x] SYSTEM_SPECIFICATION.md
- [x] Người dùng xác nhận spec (mốc mở khóa code)

## 32-65 – Luồng chính end-to-end
- [x] Khởi tạo project, /api/health, config, seed
- [x] FR-01 Đăng nhập (server + màn login)
- [x] FR-02 Lịch phòng theo ngày
- [x] FR-03 Gửi yêu cầu
- [x] FR-04 Duyệt / từ chối / Yêu cầu của tôi
- [x] Backend luồng demo chính (routes → services → repository)
- [x] Frontend luồng demo chính
- [x] Unit test BR quan trọng + 1 integration test (test.bat)
- [x] Commit, main chạy được

## 65-90 – Tính năng còn lại + wow
- [x] FR-05 Hủy, FR-06 Gợi ý phòng, FR-10 Lịch sử xử lý (QL), FR-11 Cài đặt + đổi mật khẩu, đăng nhập bằng email
- [ ] FR-08 Thống kê (Could)
- [x] Wow FR-07: đặt phòng bằng câu tự nhiên (regex, offline)
- [x] Dữ liệu mẫu sát thực tế

## 90-105 – Polish + test
- [x] Sửa lỗi trong [BUGS.md](BUGS.md) (chặn demo trước)
- [x] Chạy thử toàn bộ luồng demo, test.bat (2 lần, 23/23 AC qua HTTP)
- [ ] 105: CODE FREEZE

## 105-120 – README + tập demo
- [ ] README (cài đặt, chạy, tài khoản/dữ liệu mẫu)
- [ ] start.bat chạy sạch từ đầu
- [ ] Tập demo 3 phút
