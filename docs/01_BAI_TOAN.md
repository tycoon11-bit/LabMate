# 01 – Bài toán: LabMate (đặt phòng lab không trùng lịch)

## Bước 1 – Who / What / Why
| | Nội dung |
|---|---|
| **WHO** | Khoa CNTT, 5 phòng lab (khác sức chứa và thiết bị). **Sinh viên** đặt phòng cho nhóm/CLB; **Giảng viên** đặt cho buổi dạy hoặc thực hành; **Quản lý lab** duyệt và điều phối. Persona: *Cô Lan, quản lý lab, mỗi tuần nhận khoảng 40 tin đặt phòng qua Zalo và phải dò tay xem có trùng không.* |
| **WHAT** (gốc rễ) | Không có **một nguồn dữ liệu lịch duy nhất** và **không có quy tắc kiểm tra trùng tự động**. Zalo chỉ là kênh nhắn tin, không có trạng thái (chờ/duyệt/từ chối). Trùng lịch, không biết phòng trống, không có thống kê chỉ là triệu chứng. |
| **WHY** | Bỏ được việc dò tay (ước tính 2-3 giờ/tuần của quản lý), đưa số buổi trùng lịch về 0, có dữ liệu để biết phòng nào dư/thiếu. Phục vụ tiêu chí: tính đúng nghiệp vụ, mức hoàn thiện MVP, sáng tạo. |

**Problem statement:** Khoa CNTT cần một hệ thống đặt phòng lab tập trung, có trạng thái duyệt và **chặn trùng lịch tự động**, thay cho việc đặt qua nhóm Zalo.

## Bước 2 – Yêu cầu chức năng (MoSCoW)
| Mã | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-01 | Đăng nhập bằng tài khoản tạo sẵn, có 3 vai trò SV / GV / QL | Must |
| FR-02 | Xem danh sách phòng (sức chứa, thiết bị) và lịch đặt của từng phòng theo ngày | Must |
| FR-03 | Gửi yêu cầu đặt phòng (phòng, ngày, giờ bắt đầu-kết thúc, sĩ số, mục đích). **Từ chối ngay nếu trùng lịch đã duyệt** | Must |
| FR-04 | QL duyệt/từ chối kèm lý do; người đặt thấy trạng thái và lý do trong mục "Yêu cầu của tôi" | Must |
| FR-05 | Người đặt hủy yêu cầu của mình (trước giờ bắt đầu) | Should |
| FR-06 | Gợi ý phòng trống theo sĩ số, thiết bị và khung giờ | Should |
| FR-07 | Đặt phòng bằng câu tự nhiên → điền sẵn form và gợi ý phòng (dùng FR-06) | Should (**wow**) |
| FR-08 | Thống kê tỷ lệ sử dụng từng phòng (giờ đã duyệt / giờ mở cửa) | Could |
| FR-09 | Ưu tiên GV: duyệt yêu cầu GV thì yêu cầu SV đang chờ bị trùng giờ tự động bị từ chối, có lý do | Could |
| – | Thông báo email/Zalo, đặt lịch lặp lại, đăng ký tài khoản | Won't |

## Yêu cầu phi chức năng
| Mã | Yêu cầu | Xử lý |
|---|---|---|
| NFR-01 Tin cậy | Kiểm tra trùng phải đúng tuyệt đối, kể cả khi hai người gửi cùng lúc: kiểm tra và ghi trong cùng **1 transaction** | Làm |
| NFR-02 Bảo mật | Mỗi API kiểm tra vai trò (chỉ QL được duyệt); không trả mật khẩu trong response | Làm (mức đơn giản) |
| NFR-03 Hiệu năng | Phản hồi < 500 ms với dữ liệu demo | Tự đạt, không tối ưu |
| NFR-04 Dễ đổi | Giờ mở cửa và các quy tắc (BR) gom vào config/services để đáp ứng **yêu cầu bất ngờ của BTC** | Làm |
| – | Mã hóa nâng cao, JWT/OAuth, mở rộng tải, sao lưu | **BỎ QUA** |

## Ma trận tiêu chí → FR → độ khó
*BRIEF chưa có trọng số, nên tạm dùng các tiêu chí chấm thường gặp.*
| Tiêu chí (giả định) | FR | Độ khó |
|---|---|---|
| Chạy được MVP / kịch bản demo 1-2 | FR-01, 02, 03, 04 | S, S, M, S |
| Đúng nghiệp vụ (trả lời 3 câu hỏi nghiệp vụ) | FR-03, 05, 09 | M, S, M |
| Sáng tạo | FR-07 + FR-06 | M + S |
| Giá trị thực tế / dữ liệu | FR-08 | S |
| Thích ứng thay đổi (demo bước 4) | NFR-04 | S |

## Tính năng wow (≤ 30 phút)
**Đặt phòng bằng câu tự nhiên (FR-07):** "Thứ 5 tuần sau, 8h-10h, 30 người, cần máy chiếu" → bộ phân tích **dựa trên quy tắc (regex tiếng Việt)** tách ra ngày, giờ, sĩ số, thiết bị → gợi ý phòng phù hợp (FR-06) → bấm 1 lần để gửi. Không gọi LLM để demo chạy ổn định, offline và không tốn chi phí.

## Ràng buộc từ đề
- Đề không có ràng buộc công nghệ hay API, nên dùng stack mặc định: React Vite + Express + SQLite.
- Được dùng tài khoản tạo sẵn, nên dữ liệu seed gồm: 5 phòng, 2 SV (A, B), 1 GV, 1 QL.
- Kịch bản demo bắt buộc: A đặt P1 8-10h, QL duyệt; B đặt P1 9-11h, hệ thống từ chối.

## Điều chưa rõ → giả định
| # | Câu hỏi | Giả định |
|---|---|---|
| A1 | 2 yêu cầu **đang chờ** trùng giờ? | **Cho cả hai chờ.** Khi QL duyệt một yêu cầu, các yêu cầu đang chờ trùng giờ **tự động bị từ chối** với lý do "Trùng lịch đã duyệt". Chỉ chặn ngay khi gửi nếu trùng với lịch **đã duyệt**, đúng như kịch bản demo. |
| A2 | GV có được ưu tiên? | **Có.** Danh sách chờ duyệt xếp yêu cầu GV lên đầu. Duyệt yêu cầu GV thì yêu cầu SV đang chờ bị trùng giờ bị từ chối với lý do "Ưu tiên lịch giảng dạy". SV thấy lý do này trong "Yêu cầu của tôi". |
| A3 | Hủy đến khi nào? | Được hủy yêu cầu **đang chờ hoặc đã duyệt** cho đến **trước giờ bắt đầu**. |
| A4 | Giờ mở cửa lab | 7h-21h, đặt theo bội số 30 phút, trong 1 ngày, không đặt vào quá khứ. |
| A5 | Sĩ số vượt sức chứa | Từ chối ngay khi gửi. |
| A6 | Trọng số chấm | Chưa có. Cần bổ sung vào [BRIEF.md](hackathon/BRIEF.md). |
