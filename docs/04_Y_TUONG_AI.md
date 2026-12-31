# LabMate – 20 ý tưởng AI cho đặt và điều phối phòng lab

> **Phương án được chọn cho #1, #2 và #3** dùng chung Qwen2.5-3B-Instruct và một adapter QLoRA trên RTX 4050 6 GB. Xem [đặc tả huấn luyện, dữ liệu mẫu và tiêu chí nghiệm thu](05_SPEC_FINE_TUNING_AI.md). Các model trong bảng dưới đây là những lựa chọn ở giai đoạn lên ý tưởng.

**Đề xuất cho hackathon** — Ghép #1, #2 và #3 thành một luồng. Sinh viên mô tả việc cần làm, xác nhận thiết bị, rồi chọn lịch thay thế nếu phòng bận. Nếu chỉ đủ thời gian làm một tính năng, chọn #3 vì có thể trình diễn ngay sau tình huống trùng lịch bắt buộc trong [BRIEF](hackathon/BRIEF.md).

## Điểm xuất phát

- [FR-07](../server/src/services/nlpService.js) hỗ trợ LLM local nếu cấu hình `LABMATE_LLM_URL`, dùng regex khi không bật LLM hoặc khi LLM gặp lỗi. Với regex, “không cần GPU” vẫn khớp từ GPU. Đây là ca thử tốt để so sánh hai cách đọc câu.
- [FR-06](../server/src/services/suggestService.js) lọc một khung giờ, xếp theo sức chứa rồi số yêu cầu chờ. Khi hết phòng, người dùng phải tự thử giờ khác. Theo [dữ liệu mẫu](../server/src/db/seed.js), chỉ P3 có GPU và chỉ P4 có bộ IoT.
- [FR-08](../server/src/services/statsService.js) còn trả 501. [CSDL](../server/src/db/schema.sql) lưu mục đích và trạng thái đơn, chưa lưu thiết bị yêu cầu, lượt tìm thất bại, lịch sử chuyển trạng thái đầy đủ hay điểm danh. Giờ đã duyệt chỉ phản ánh thời gian được đặt.

Các model dưới đây là ứng viên để thử nghiệm. Cột cuối mô tả cách đánh giá đề xuất, chưa có kết quả đo. Ưu tiên theo mức sát đề, dữ liệu sẵn có và khả năng trình diễn.

## A. Thử được với lịch mẫu và tình huống tự soạn

| # | Tính năng và ví dụ | Model và vai trò | Cách kiểm tra |
|---|---|---|---|
| 1 | **Đặt phòng qua hội thoại**. “Mai nhóm mình 12 bạn, từ 2 giờ chiều”. Hệ thống hỏi thời lượng, nhớ câu trước khi nhận “90 phút nhé”. | Qwen2.5-7B-Instruct trích trường, phủ định và cập nhật bản nháp qua từng lượt. | So với regex trên 30 hội thoại có sửa giờ, thiếu dữ kiện và phủ định. Đếm bản nháp đúng toàn bộ trường. |
| 2 | **Suy ra thiết bị từ bài thực hành**. “Lắp cảm biến độ ẩm” → hỏi có cần bộ IoT của P4. | BGE-M3 so khớp mô tả với danh mục bài thực hành do khoa biên soạn. Chỉ áp dụng thiết bị sau khi xác nhận. | Giảng viên gán nhãn 20 bài. Đếm số bài có gợi ý đúng trong hai lựa chọn đầu và số lần gợi ý thừa GPU. |
| 3 | **Tìm lịch thay thế khi trùng**. “Ưu tiên giữ giờ, nếu đổi thì muộn nhất 12h”. Hiện tối đa ba phương án kèm đánh đổi. | Qwen2.5-7B-Instruct tách điều kiện bắt buộc và sở thích. Server liệt kê lịch hợp lệ và xếp theo sở thích. | Đo tỷ lệ có phương án được chọn trong ba gợi ý đầu. Thử cả trường hợp vô nghiệm và yêu cầu giới hạn giờ. |
| 4 | **Đặt bằng giọng nói** cho người đang di chuyển. Đọc lại ngày, giờ và sĩ số trước khi mở form. | Whisper large-v3-turbo chuyển tiếng Việt thành văn bản rồi chuyển sang bộ phân tích. | Thu 20 câu có đồng ý của người nói, đo tỷ lệ đúng cả giờ và sĩ số trong môi trường ồn. |
| 5 | **Dán ảnh thời khóa biểu**. Giảng viên chọn một dòng để tạo bản nháp. | Qwen2.5-VL-7B-Instruct đọc bảng. Server đổi số tiết sang giờ theo bảng tiết của trường. | So ngày, tiết và lớp với 10 ảnh đã che thông tin cá nhân. Đánh dấu ô không chắc chắn. |
| 6 | **Chuyển hội thoại Zalo thành danh sách yêu cầu**. Tách nhiều nhóm và nhận ra tin sửa lịch. | Qwen2.5-7B-Instruct liên kết tin nhắn, xuất từng bản nháp có trích đoạn đối chiếu. | Dùng đoạn chat giả lập có đổi giờ và hủy. Đếm số đơn trùng hoặc gán nhầm nhóm. Mỗi chủ đơn tự xác nhận. |
| 7 | **Hỏi đáp quy định có dẫn nguồn**. “Bị từ chối rồi có tính vào 5 lượt không?” | BGE-M3 tìm điều khoản trong bộ quy tắc đã duyệt, Qwen2.5-7B-Instruct trả lời kèm mã BR và giới hạn lấy từ config. | So với đáp án quản lý duyệt, gồm câu ngoài tài liệu và trường hợp đổi giới hạn trong config. |
| 8 | **Kiểm tra yêu cầu trước khi gửi**. Mục đích ghi “thi cho 40 bạn” nhưng form nhập 4. | Qwen2.5-7B-Instruct trích số lượng và ngữ cảnh trong mục đích để đối chiếu form. | Đo cảnh báo sai trên câu chứa mã lớp, số máy, số nhóm. Chỉ hỏi lại khi có mâu thuẫn. |
| 9 | **Xem trước tác động khi duyệt**. Cho quản lý thấy đơn nào sẽ bị từ chối và nhóm nào còn cách chuyển. | Qwen2.5-7B-Instruct tóm tắt kết quả mô phỏng BR-09 và phương án #3 do server tính. | Dùng cặp đơn P3 có sẵn. So ID bị ảnh hưởng với kết quả duyệt trên DB thử nghiệm. |
| 10 | **Soạn lý do từ chối có hướng xử lý**. Quản lý chọn “bảo trì TV”, nhận bản nháp kèm phòng thay thế đã kiểm tra. | Qwen2.5-7B-Instruct diễn đạt từ lý do đã chọn và lịch hợp lệ. Quản lý sửa trước khi gửi. | Kiểm tra giới hạn 5–200 ký tự, số chi tiết bị bịa và tỷ lệ bản nháp dùng được ngay. |
| 11 | **Tìm lại buổi tương tự**. “Đặt giống buổi ôn mạng lần trước” → mở đơn cũ của chính mình để sao chép. | BGE-M3 tìm theo nghĩa trong lịch sử đã lọc theo chủ đơn. Chọn ngày mới và kiểm tra lại phòng. | Đo tỷ lệ tìm đúng trong ba kết quả đầu, thử hai tài khoản có cùng mục đích để kiểm tra phân quyền. |
| 12 | **Lập kế hoạch nhiều buổi từ đề cương**. Tách tuần học, thời lượng, nhu cầu máy và hiển thị các buổi chưa xếp được. | Qwen2.5-7B-Instruct đọc đề cương thành danh sách buổi. Server đối chiếu lịch, giới hạn 30 ngày và 5 đơn/ngày. | Thử đề cương có tuần nghỉ, buổi quá 3 giờ và ngày ngoài phạm vi. Đếm buổi bị bỏ sót hoặc sai ngày. |

## B. Hỗ trợ quản lý sau khi có số liệu và tài liệu vận hành

| # | Tính năng và ví dụ | Model và dữ liệu cần có | Cách kiểm tra |
|---|---|---|---|
| 13 | **Hỏi thống kê bằng tiếng Việt**. “Tuần trước phòng nào có nhiều giờ đặt nhất?” | Qwen2.5-7B-Instruct chọn chỉ số và khoảng ngày từ danh sách cho phép. Hoàn thiện FR-08 để server tính số. | Đối chiếu 20 câu với truy vấn chuẩn, kiểm tra chỉ quản lý truy cập được. |
| 14 | **Tìm nguyên nhân mất lượt đặt**. Tách nhóm trùng lịch, thiếu GPU, vượt sức chứa, bảo trì. | BGE-M3 + HDBSCAN gom cụm lý do tự do. Bổ sung mã lỗi và lượt tìm không có kết quả vì đơn bị chặn chưa vào bookings. | Quản lý kiểm tra mẫu từng cụm và đối chiếu tổng sự kiện sau khi loại lượt thử lại. |
| 15 | **Phân loại báo hỏng thiết bị**. “Máy số 7 không xuất hình” → gợi ý nhóm sự cố và phiếu tương tự. | BGE-M3 tìm phiếu gần nhất trong kho sự cố đã gắn nhãn phòng, thiết bị, cách xử lý. | Đo tỷ lệ phân loại đúng và thời gian chuyển phiếu. Quản lý xác nhận trước khi đánh dấu thiết bị hỏng. |
| 16 | **Gợi ý thời điểm bảo trì ít ảnh hưởng**. Tìm 2 giờ liên tục để sửa P3. | CatBoostRegressor dự báo số yêu cầu theo phòng, thứ, giờ, tuần học. Loại khung đã duyệt và hiển thị riêng đơn chờ. | So số yêu cầu bị ảnh hưởng với cách chọn giờ vắng trung bình khi thử lại trên tuần cũ. |

## C. Cần lịch sử thực tế hoặc dữ liệu mới

| # | Tính năng và ví dụ | Model và dữ liệu cần có | Cách kiểm tra |
|---|---|---|---|
| 17 | **Bản đồ nhu cầu tuần tới**. Cảnh báo P3 có thể quá tải trước tuần nộp đồ án. | PoissonRegressor dự báo số lượt yêu cầu theo ca từ lịch học, lịch thi và lượt đặt, gồm cả lượt bị chặn đã loại trùng. | So sai số tuyệt đối trung bình với mức trung bình cùng thứ, cùng giờ các tuần trước. |
| 18 | **Ước lượng thời gian chờ duyệt**. Hiện khoảng dự kiến để người đặt chủ động. | CatBoostRegressor với quantile loss học từ giờ gửi, độ dài hàng chờ lúc gửi và thời điểm quyết định thủ công. Cần nhật ký sự kiện. | Đo sai số trung vị và tỷ lệ thời gian thực nằm trong khoảng dự báo. Theo dõi riêng đơn hết hạn. |
| 19 | **Nhắc xác nhận để giảm bỏ phòng**. Ưu tiên nhắc những ca có khả năng bị bỏ trống. | Logistic Regression dùng thời gian đặt trước, khung giờ, thời lượng và nhãn check-in đã xác minh. | So tỷ lệ bỏ phòng giữa nhóm nhắc và nhóm đối chứng. Không dùng điểm dự báo để từ chối hoặc tự hủy. |
| 20 | **Tư vấn đầu tư thêm GPU hay bộ IoT**. Ước lượng bao nhiêu buổi có thể phục vụ thêm nếu trang bị GPU cho P2. | CatBoostRegressor dự báo nhu cầu theo thiết bị đã xác nhận. Mô phỏng cùng tập yêu cầu với hai cấu hình phòng, kể cả lượt không tìm được chỗ. | Đối chiếu dự báo trên kỳ sau, báo số buổi tăng thêm theo từng kịch bản và ghi rõ giả định về chi phí. |

## 10 tính năng thiết thực theo độ phủ trên đơn đặt phòng

**Nên làm trước #1, #2 và #3.** Người đặt mô tả buổi học, xác nhận thiết bị rồi chọn lịch khác nếu phòng bận. Nếu ưu tiên giảm thao tác cho người đặt thường xuyên, bổ sung #11. Nếu ưu tiên quản lý, chọn #9 vì 2 trong 5 đơn chờ của mẫu giao giờ ở P3.

**Cách đọc tỷ lệ.** LabMate chưa ghi nhận lượt dùng 20 tính năng AI. Bảng xếp 10 đề xuất theo số đơn có tình huống phù hợp chia cho 20 đơn khảo sát. Một đơn có thể xuất hiện nhiều lần. Mức 100% nghĩa là có thể tích hợp vào mọi lượt tạo đơn, chưa cho biết bao nhiêu người sẽ chọn dùng.

Trong 76 đơn ở bản SQLite khi phân tích, 71 đơn khớp thông tin đặt phòng của [bộ dữ liệu mẫu](../server/src/db/seed.js). Loại 56 đơn do hàm `history()` sinh lặp, giữ 15 đơn kịch bản và 5 đơn bổ sung (ID 57–76). Mẫu nhỏ này phục vụ chọn tính năng để thử nghiệm. Các ý tưởng cần dữ liệu ngoài đơn như ghi âm, tin nhắn Zalo hay phiếu báo hỏng chưa thể so sánh tần suất bằng cách này.

| Hạng | Tính năng | Số đơn | Độ phủ | Dấu hiệu dùng để đếm |
|---|---|---:|---:|---|
| 1 | #1 Đặt phòng qua hội thoại | 20/20 | 100% | Mọi đơn đều có thể bắt đầu bằng hội thoại thay cho nhập form. |
| 1 | #8 Kiểm tra trước khi gửi | 20/20 | 100% | Mọi đơn đều có mục đích và sĩ số để kiểm tra. Đây là số đơn có thể kiểm tra, chưa đo số lỗi phát hiện. |
| 3 | #2 Gợi ý thiết bị theo mục đích | 15/20 | 75% | Mục đích chứa “thực hành”, “lập trình”, “IoT”, “Kaggle”, “fine-tune” hoặc “CCNA”. Cần hỏi lại người đặt trước khi lọc phòng. |
| 4 | #19 Nhắc xác nhận trước buổi học | 10/20 | 50% | Đơn đã duyệt, có thể nhắc trước giờ bắt đầu. Cần dữ liệu điểm danh để dự báo nguy cơ bỏ phòng. |
| 5 | #11 Tìm lại buổi tương tự | 8/20 | 40% | Cùng người từng gửi đơn cho cùng phòng trước đó trong mẫu, xét theo thời điểm tạo. |
| 6 | #5 Đọc ảnh thời khóa biểu | 6/20 | 30% | Đơn giảng viên có mã lớp trong mục đích. Chưa biết có bao nhiêu người có sẵn ảnh. |
| 7 | #18 Ước lượng thời gian chờ duyệt | 5/20 | 25% | Đơn mang trạng thái PENDING tại thời điểm khảo sát. Cần lịch sử xử lý thực tế để huấn luyện. |
| 8 | #3 Gợi ý lịch thay thế | 4/20 | 20% | Hai đơn chờ trùng nhau và hai đơn bị từ chối với lý do có chữ “ưu tiên”. Các lượt bị chặn ngay khi gửi không được lưu. |
| 9 | #10 Soạn lý do từ chối kèm hướng xử lý | 3/20 | 15% | Ba đơn bị từ chối có thể kèm hướng xử lý. Đơn tự động đã có lý do theo BR-09, chỉ cần bổ sung phương án khác nếu có. |
| 10 | #9 Xem trước tác động khi duyệt | 2/20 | 10% | Hai đơn chờ ở P3 giao giờ, tương đương 40% trong 5 đơn chờ. Hai đơn này thuộc cùng một xung đột. |

**Cách đo sau khi triển khai.** Trong 30 ngày, tính tỷ lệ sử dụng từng tính năng bằng số phiên đủ điều kiện có dùng tính năng ít nhất một lần chia cho tổng số phiên đủ điều kiện. Ví dụ với #3, ghi cả lần trùng lịch bị chặn trước khi lưu và chỉ tính thành công khi người dùng chọn lịch thay thế. Với #8 chạy tự động, đo riêng tỷ lệ cảnh báo dẫn đến sửa đơn.

## Kịch bản demo gợi ý

1. Ngày mai, A đặt P1 từ 08:00 đến 10:00 và quản lý duyệt như đề bài.
2. B chọn P1 từ 09:00 đến 11:00 cho 35 người. Server trả lỗi trùng lịch. B nói “Cần máy chiếu, ưu tiên giữ giờ, trễ nhất kết thúc lúc 12 giờ”.
3. Với dữ liệu mẫu ban đầu, hiển thị **P2 09:00–11:00** trước vì giữ giờ và đủ 50 chỗ, rồi **P1 10:00–12:00** vì giữ phòng và chạm biên hợp lệ. P3 chỉ có 30 chỗ. B chọn một bản nháp rồi tự gửi.
4. Đổi yêu cầu thành “35 người, bắt buộc có GPU”. Hệ thống giải thích P3 chỉ có 30 chỗ và hỏi có thể chia nhóm hay không. Đổi giờ đơn thuần sẽ không giải quyết được.

## Điểm tích hợp và tiêu chí nghiệm thu

- Mở rộng [SmartBookingBox](../client/src/components/SmartBookingBox.jsx) với bản nháp có thể sửa. Giữ đường đi hiện tại khi model lỗi hoặc mất mạng. API parse hiện giới hạn 200 ký tự nên cần đường nhập riêng cho tài liệu và hội thoại dài.
- Tách điều kiện bắt buộc khỏi sở thích. Chuẩn hóa thời gian theo ngày tham chiếu của server. Liệt kê ca theo [config](../server/src/config.js), kiểm tra lịch cá nhân và hạn mức trước khi gợi ý. Bổ sung lưu thiết bị bắt buộc và kiểm tra lại lúc gửi vì hiện thiết bị chỉ tham gia bước gợi ý.
- Gọi model ngoài transaction. [BookingService](../server/src/services/bookingService.js) vẫn kiểm tra lúc gửi và duyệt. Không cho model ghi DB. Không chuyển tên, email hay lịch của người khác sang model khi không cần thiết.
- Bổ sung ca thử vào [NLP](../server/tests/nlpService.test.js) và [luồng demo](../server/tests/demoFlow.int.test.js) cho phủ định, chạm biên, hết phòng, quá hạn mức, model trả sai cấu trúc và phòng vừa được duyệt trong lúc người dùng cân nhắc.
- Với #16–20, tách dữ liệu huấn luyện và đánh giá theo thời gian. Chỉ dùng thông tin có tại thời điểm dự báo. Dữ liệu seed phục vụ minh họa giao diện, không đủ để kết luận hiệu quả dự báo.
