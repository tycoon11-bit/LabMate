# BRIEF

## Giờ bắt đầu
(điền)

## Giờ kết thúc
(điền — code freeze = kết thúc − 15 phút)

## Đề bài
Đề 1 — LabMate: đặt phòng lab không trùng lịch
Vấn đề thực tế: Khoa CNTT có 5 phòng lab với sức chứa và thiết bị khác nhau. Sinh viên và giảng viên đặt phòng qua nhóm Zalo, nên thường xuyên trùng lịch, quản lý lab không biết phòng nào đang trống, và không có lịch sử để thống kê.
Người dung: Sinh viên, Giảng viên, Quản lý lab.
MVP bắt buộc (phải chạy được khi demo)
1.	Đăng nhập theo 3 vai trò (được dùng tài khoản tạo sẵn).
2.	Xem danh sách phòng và lịch đã đặt của mỗi phòng theo ngày.
3.	Gửi yêu cầu đặt phòng theo khung giờ; hệ thống từ chối nếu trùng lịch đã duyệt.
4.	Quản lý lab duyệt hoặc từ chối yêu cầu, kèm lý do; người đặt thấy trạng thái mới.
========================================================================
Hướng sáng tạo:
•	Gợi ý phòng trống phù hợp với sĩ số và thiết bị cần dùng.
•	Đặt phòng bằng câu lệnh tự nhiên, ví dụ: "Thứ 5 tuần sau, 30 người, cần máy chiếu".
•	Bảng thống kê tỷ lệ sử dụng từng phòng.
Câu hỏi nghiệp vụ:
•	Hai yêu cầu đang chờ duyệt trùng khung giờ thì xử lý thế nào: cho cả hai chờ, hay chặn ngay khi gửi?
•	Giảng viên có được ưu tiên hơn sinh viên không? Nếu có, sinh viên bị ảnh hưởng được báo ra sao?
•	Người đặt được hủy yêu cầu đến khi nào?
Kịch bản demo:
1.	Sinh viên A đặt phòng P1 từ 8h đến 10h; quản lý duyệt.
2.	Sinh viên B đặt P1 từ 9h đến 11h cùng ngày: hệ thống từ chối vì trùng lịch.
3.	Trình diễn tính năng sáng tạo của nhóm.
4.	Trình diễn phần đã thay đổi theo yêu cầu bất ngờ của BTC.


## Tiêu chí chấm (kèm trọng số)
| Tiêu chí | Trọng số |
|---|---|
| | |

## Ràng buộc
-

## Dữ liệu/API được cung cấp
-

## Stack
Mặc định: React (Vite) + Node/Express + SQLite (better-sqlite3). Đổi nếu đề yêu cầu: (ghi ở đây)
