# LabMate — Nhật ký phát triển

## 31/12/2026 · Hoàn tất huấn luyện AI V2

**500/500 bước, 2 epoch trên 2.000 mẫu.** Đã tiếp tục từ checkpoint 240 với `--no-eval`. Máy lưu bản cuối lúc 09:25 giờ Việt Nam. Tổng thời gian tính toán 260 bước lần này khoảng 19 phút 46 giây. Ba bước 241–243 được tính lại nên `steps.jsonl` có 503 dòng cho 500 số bước riêng biệt.

- [Hướng dẫn xem thử](ai/README.md) · Chạy `.\ai\preview.bat "D:\migra-ai\runs\labmate-v2\train-20261230-1643"` từ gốc dự án.
- Đã kiểm tra manifest, prompt, schema, mã băm adapter V1 và cấu hình LoRA rank 8. Cả 144 tensor của `final/adapter_model.safetensors` có giá trị hữu hạn và khớp với `latest.pt` bước 500. Đỉnh bộ nhớ PyTorch cấp phát là 3.842 MiB.
- SHA-256 của tệp 7.391.728 byte là `1e62856ab74b154f1fe468884f892cbf4f1241351effb476a22f33b4b810394c`.
- PB-15 chờ người dùng kiểm tra thủ công. Chưa đánh giá V2 trên dev hoặc test, chưa nạp vào web và chưa triển khai Voice Chat.

## 31/12/2026 · Đồng bộ GitHub

Đã đẩy [mã nguồn và README tiếng Anh](https://github.com/tycoon11-bit/LabMate/commit/5d0eed4413a981f85ccfcdec15f681510a281972) lên `labmate/main`. Nhánh cục bộ `labmate-main` theo dõi repo mới. Giữ nguyên `origin` và nhánh `main` cũ. Loại trừ DB, checkpoint, tệp môi trường và hai tệp RAR ngoài dự án. Trước khi đẩy đã kiểm tra 87 test backend, build client, quét tài khoản mẫu trong bản build và kiểm thử SQL V2. Vite cảnh báo kích thước gói JavaScript vượt 500 kB.

## 30/12/2026 · Thiết kế lại database, use case và sơ đồ

Đã bổ sung [hồ sơ thiết kế V2](docs/design/README.md) cho 16 module. Có [26 use case và 10 kịch bản nghiệm thu](docs/design/USE_CASES.md), [13 sơ đồ PDF](docs/design/LabMate.pdf), [draw.io](docs/design/LabMate.drawio), SVG, [từ điển 106 cột](docs/design/DICTIONARY.md) và [phương án chuyển đổi](docs/design/DATABASE.md). Phân biệt schema 4 bảng đang chạy với phương án 20 bảng, 22 khóa ngoại.

Chạy `node docs/design/database/verify.mjs` đạt 5 nhóm kiểm thử trong bộ nhớ. Nguồn mẫu cố định có 7 tài khoản, 5 phòng và 71 đơn. Đã thử hoàn tác khi dữ liệu sai, trùng lịch, duyệt và hủy, bảo trì, thông báo, nhật ký, phiên và dữ liệu phiên bản AI. Chưa áp dụng schema vào backend, chưa chuyển dữ liệu thật. PB-07 và PB-08 vẫn cần diễn tập phục hồi và kiểm thử nhiều kết nối. Không chạy train hoặc eval trong lần thiết kế này.

**Đối chiếu tài liệu** · Đã kiểm tra đủ 13 sơ đồ trong [bản HTML](docs/design/index.html), SVG, draw.io và PDF. Các mã UC01–UC26 trên sơ đồ khớp với đặc tả. [ERD tổng thể](docs/design/diagrams/13-erd-overview.svg) khớp với 20 bảng và 22 khóa ngoại trong [schema V2](docs/design/database/schema.sql). Mười kịch bản nghiệm thu đã được viết, chưa chạy đủ trên ứng dụng tích hợp.

## 30/12/2026 · Sắp xếp thư mục

Đưa [README](README.md) về gốc, gom đề bài, kế hoạch, kịch bản demo, liên kết slide và nhật ký lỗi vào [docs/hackathon](docs/hackathon/). Bộ test thật vẫn nằm trong [server/tests](server/tests/). Đã dọn hai bản build tạm tạo trong quá trình kiểm tra Sprint 1. Giữ nguyên lệnh chạy, dữ liệu SQLite và checkpoint AI.

## 30/12/2026 · Sprint 1 thực hiện sớm

**PB-01 đến PB-04 đã qua kiểm thử kỹ thuật, chờ người dùng nghiệm thu.** Sprint 1 gồm 6 bước trên 7 module. Bảng dưới đây ghi phạm vi đã làm trong Sprint 1. Các yêu cầu còn lại của từng module được theo dõi trong [Product Backlog](docs/agile/BACKLOG.md).

| Bước | Module | Phần đã triển khai và kiểm thử |
|---|---|---|
| 1 | [M13 · Database](docs/agile/modules/M13.md) | Tách demo, test, staging và production. Kiểm tra đường dẫn và nhãn môi trường SQLite. Giữ nguyên DB cũ. |
| 1 | [M16 · Cấu hình triển khai](docs/agile/modules/M16.md) | Yêu cầu chọn rõ chế độ demo. Chặn start và reset khi cấu hình trỏ sang môi trường triển khai. |
| 2 | [M04 · Bảo mật](docs/agile/modules/M04.md) | Gỡ tài khoản và nút điền sẵn khỏi giao diện, kiểm tra bản build và bỏ in mật khẩu khi tạo dữ liệu mẫu. |
| 3 | [M01 · Xác thực](docs/agile/modules/M01.md) | Lưu mã băm token trong DB. Phiên hết hạn sau 30 phút không hoạt động hoặc tối đa 12 giờ. Đổi mật khẩu thu hồi mọi token cũ và cấp token mới. |
| 4 | [M02 · Quản lý tài khoản](docs/agile/modules/M02.md) | Cấp MANAGER đầu tiên bằng `bootstrap:manager`, chống tạo trùng và buộc đổi mật khẩu lần đầu. |
| 5 | [M03 · Phân quyền](docs/agile/modules/M03.md) | API kiểm tra quyền của sinh viên, giảng viên và quản lý, chặn xử lý đơn trái quyền. |
| 6 | [M08 · Lịch phòng](docs/agile/modules/M08.md) | Lịch chung của sinh viên và giảng viên chỉ hiển thị giờ và trạng thái. Quản lý xem thêm tên và mục đích. Chủ đơn xem chi tiết trong mục của mình. |

**Kết quả** — 87/87 test backend đạt. Frontend build thành công, còn cảnh báo kích thước tệp JS chính. Đã thử đăng nhập và xem lịch theo vai trò trên Chrome với dữ liệu giả. Chưa deploy Internet hoặc tạo tài khoản thật. Xem [bằng chứng và hướng dẫn chạy](docs/agile/SPRINT-01-REVIEW.md).

**Sprint 2 dự kiến ngày 31/12/2026** — Ưu tiên phần còn lại của PB-05 gồm chuyển Bearer từ localStorage sang cookie HttpOnly, Secure, SameSite và bảo vệ CSRF. Tiếp theo, cân nhắc PB-06 đến PB-09 theo năng lực Sprint. Quản trị tài khoản đầy đủ và vai trò ADMIN thuộc PB-10. AI V2 vẫn tạm dừng ở checkpoint 240/500.

## 30/12/2026 · Bàn giao AI và rà soát trước Sprint 1

**AI V2 đang tạm dừng ở checkpoint 240/500 bước (48%).** Web đã build và chạy kiểm thử trên máy cá nhân. Chưa triển khai lên Internet.

### Hướng dẫn tại thời điểm tạm dừng ngày 30/12

> Phiên này đã hoàn tất ngày 31/12. Lệnh resume dưới đây được giữ để đối chiếu lịch sử.

- Nhật ký `steps.jsonl` ghi đến bước 243. Checkpoint `latest.pt` đã được kiểm tra, lưu đến bước 240. Khi tiếp tục, chương trình sẽ tính lại các bước 241–243.
- Còn 260 bước, ước tính khoảng 18 phút chạy GPU theo tốc độ đã đo. Thời gian thực tế phụ thuộc vào tải máy.
- Chỉ tiếp tục khi người dùng yêu cầu. Sau khi train xong, để người dùng kiểm tra thủ công trước khi chấm dev. Giữ tập test khóa và hoãn Voice Chat.

Chạy từ thư mục gốc bằng PowerShell trên laptop đã dùng để train.

```powershell
$python = 'D:\migra-ai\venv\Scripts\python.exe'
$v1 = 'D:\migra-ai\runs\labmate-v1\train-20261230-1532'
$v2 = 'D:\migra-ai\runs\labmate-v2\train-20261230-1643'
& $python -B -u ai/train.py train --dataset booking-v2 --init-run "$v1" --no-eval --epochs 2 --resume "$v2"
```

Khi đã có `summary.json` và adapter trong `final/`, dùng `.\ai\preview.bat "$v2"` để thử hội thoại hoặc thêm `--raw` để xem đầu ra không giới hạn cấu trúc JSON. Xem [hướng dẫn huấn luyện](ai/README.md).

### Kết quả và quyết định về AI

Ba tính năng dùng chung Qwen2.5-3B-Instruct với một adapter LoRA rank 8, huấn luyện QLoRA 4-bit trên RTX 4050 Laptop 6 GB. Model đọc yêu cầu và cập nhật bản nháp. Backend chịu trách nhiệm kiểm tra lịch trống, quyền và điều kiện đặt phòng.

| Tác vụ | Dev V1 | Số lượt train V2 |
|---|---:|---:|
| AI-01 · Điều kiện đổi lịch khi trùng phòng | 3/25 | 560 |
| AI-02 · Tư vấn theo mục đích và thiết bị | 12/25 | 440 |
| AI-03 · Đặt và sửa lịch qua hội thoại | 27/40 | 800 |
| Yêu cầu mơ hồ hoặc ngoài phạm vi | 6/10 | 200 |
| **Tổng** | **48/100** | **2.000** |

- **V1** hoàn thành 300 bước. Trên dev, 94/100 đầu ra đúng cấu trúc. Khi tự nối ngữ cảnh, chỉ 1/10 hội thoại đúng cả bốn lượt. Xem [báo cáo dev V1](ai/reports/train-20261230-1532/README.md).
- **V2** khởi tạo từ adapter cuối V1, giữ 800 mẫu cũ và thêm 1.200 mẫu tổng hợp. Tập trung vào giữ phòng hay giữ giờ, ưu tiên hay bắt buộc, phủ định thiết bị và câu mở đầu nhiều thông tin. Dùng lại dev và test V1. **Chưa có điểm V2.**
- **Kiểm tra kỹ thuật** đã qua 19 kiểm thử Python. Công cụ xem thử có bộ lọc JSON và chặn việc suy diễn thời lượng từ câu xác nhận ngắn. Dịch vụ web hiện chưa nạp adapter V2.

Tài liệu liên quan gồm [đặc tả AI](docs/05_SPEC_FINE_TUNING_AI.md), [manifest V2](ai/data/booking-v2/manifest.json) và [định hướng Voice Chat](docs/06_HUONG_TRIEN_KHAI_VOICE_CHAT.md).

### Rà soát trước khi đưa web lên Internet

Frontend build thành công và backend đạt 71/71 kiểm thử trên máy cá nhân. Chưa kiểm thử tải hoặc xác minh cấu hình máy chủ production. Danh sách dưới đây là mốc trước Sprint 1. Xem bản bàn giao mới nhất để biết phần đã hoàn thành.

- [ ] Gỡ tài khoản demo khỏi [trang đăng nhập](client/src/pages/LoginPage.jsx) và vô hiệu hóa tài khoản mẫu trên môi trường thật.
- [ ] Tách dữ liệu demo khỏi production. Chặn [script seed](server/src/db/seed.js) trên production vì script xóa dữ liệu trước khi tạo mẫu.
- [ ] Bổ sung thời hạn phiên, thu hồi phiên khi đổi mật khẩu và giới hạn số lần đăng nhập sai. Rà soát quyền xem họ tên, mục đích sử dụng phòng.
- [ ] Thiết lập lưu trữ bền vững, migration, sao lưu và thử khôi phục. PostgreSQL là phương án đề xuất khi mở rộng. Hiện hệ thống dùng SQLite.
- [ ] Phục vụ bản build qua HTTPS, chuyển tiếp `/api` đến Express, cấu hình múi giờ Việt Nam và giám sát dịch vụ.

### Kế hoạch 16 module

Kiến trúc đề xuất là ứng dụng nguyên khối chia theo module. Giữ React, Express và dịch vụ AI Python. Bảng này mô tả kế hoạch, bao gồm cả các chức năng đã có.

| Nhóm | Module | Hướng phát triển |
|---|---|---|
| Tài khoản và bảo mật | M01 Xác thực · M02 Người dùng · M03 Phân quyền · M04 Bảo mật | Hoàn thiện phiên đăng nhập, quản lý tài khoản và tách quyền quản trị hệ thống khỏi quản lý phòng |
| Nghiệp vụ | M05 Phòng · M06 Đặt phòng · M07 Duyệt đơn · M08 Lịch · M09 Thông báo · M10 Thống kê | Giữ luồng đặt và duyệt hiện có, bổ sung quản lý thiết bị, bảo trì và nhắc lịch |
| AI | M11 Trợ lý đặt phòng · M12 Quản lý model | Hoàn thành V2, kiểm tra và đánh giá trước khi tích hợp |
| Dữ liệu | M13 Database · M14 Nhật ký thao tác | Quản lý thay đổi schema, sao lưu và truy vết thao tác |
| Hạ tầng | M15 Giám sát và ghi log · M16 Triển khai và cấu hình | Tách môi trường, cấu hình HTTPS và cảnh báo lỗi |

**Ưu tiên đề xuất** là M04, M01, M03, M13 và M16 trước khi mở truy cập công khai. Tiếp theo là M02 và M14.
