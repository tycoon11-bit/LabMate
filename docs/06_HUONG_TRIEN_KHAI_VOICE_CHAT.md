# LabMate · Hướng triển khai đặt phòng bằng giọng nói

**Đề xuất cho bản đầu** là bấm mic để nói từng lượt, xem và sửa lời vừa nói, nghe LabMate hỏi lại bằng tiếng Việt rồi xác nhận trên form. Người dùng có thể chuyển sang gõ chữ bất kỳ lúc nào mà vẫn giữ bản nháp.

Đây là kế hoạch kỹ thuật. Adapter chính thức đang chờ người dùng kiểm tra. Chưa đánh giá Qwen, cài thêm model, thu âm hoặc thay đổi ứng dụng.

## 1. Kiến trúc trên laptop

| Công đoạn | Thành phần | Trách nhiệm |
|---|---|---|
| Thu âm | React, MediaRecorder | Bật mic theo thao tác của người dùng, dừng và cho phép hủy |
| Nghe tiếng Việt | faster-whisper với Whisper `small` đa ngôn ngữ, CPU INT8 | Chuyển âm thanh thành văn bản, cho sửa trước khi gửi |
| Hiểu yêu cầu | Qwen2.5-3B-Instruct 4-bit + adapter `final/` trên RTX 4050 | Trả thay đổi của bản nháp theo [schema đã train](ai/turn.schema.json) |
| Điều phối | Express, SQLite | Hỏi phần còn thiếu, tra phòng, tìm lịch thay thế và tạo câu phản hồi |
| Đọc phản hồi | SpeechSynthesis trên trình duyệt | Đọc câu hỏi hoặc phương án đầu tiên. Hiện đủ lựa chọn trên màn hình |

Chỉ Qwen được fine-tune. Whisper là model nhận dạng có sẵn, chạy CPU để dành GPU 6 GB cho Qwen. Cần tải trọng số Whisper trước khi demo offline. [Tài liệu faster-whisper](https://github.com/SYSTRAN/faster-whisper) hướng dẫn cấu hình CPU INT8, lọc khoảng im lặng và giải mã âm thanh bằng PyAV.

## 2. Thứ tự triển khai

### Bước 1 · Nối trợ lý văn bản với LabMate

- [preview.py](../ai/preview.py) đã nạp adapter, còn [serve.py](../ai/serve.py) hiện chỉ nạp model gốc. Sau khi người dùng kiểm tra model, tách hàm nạp adapter để dùng chung. Thêm đường gọi nội bộ dành cho hợp đồng mới. Dùng cùng một bản Qwen trong bộ nhớ, tuần tự hóa các yêu cầu và tắt adapter khi xử lý prompt FR-07 cũ.
- Bổ sung `POST /api/nlp/assist` cho sinh viên và giảng viên. Nhận `{text, draftId?}` với 1–200 ký tự, kể cả “ừ”, “có”. [API parse hiện tại](../server/src/routes/nlp.js) chỉ xử lý một lượt và yêu cầu tối thiểu 3 ký tự. Giữ nguyên API cũ cho tính năng đặt nhanh.
- Server quản lý `draft`, `ask` và `conflict` theo người dùng và phiên. Chỉ áp dụng thay đổi sau khi kiểm tra schema. Lỗi model thì giữ bản nháp. Không dùng mô hình để xác nhận phòng trống hay duyệt đơn.
- Trả `{draftId, draft, question, reply, suggestions, canReview}`. Express tạo `reply` từ dữ kiện và kết quả tra cứu đã xác minh. Đọc câu ngắn bằng tiếng Việt, không đọc JSON. Tái sử dụng [quy tắc tìm lịch](05_SPEC_FINE_TUNING_AI.md) khi hết phòng hoặc nhận lỗi 409.

**Mốc hoàn thành** — Người dùng gõ được nhiều lượt, sửa sĩ số, xác nhận thiết bị và chọn lịch khác. Khi chưa có micro, toàn bộ luồng này vẫn hoạt động.

### Bước 2 · Thêm nút mic vào ô đặt phòng

1. Tạo `VoiceBookingButton.jsx` bên cạnh ô nhập của [SmartBookingBox.jsx](../client/src/components/SmartBookingBox.jsx). Chỉ xin quyền khi bấm. Chạy trên localhost hoặc HTTPS theo yêu cầu của [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia).
2. Bấm lần đầu để ghi, bấm lần nữa để dừng. Đề xuất giới hạn 15 giây mỗi lượt, kèm nút hủy và đồng hồ. Chọn định dạng thu bằng [MediaRecorder.isTypeSupported](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static), ưu tiên WebM/Opus. Dừng track khi hoàn tất, hủy hoặc rời trang.
3. Gửi âm thanh dạng Blob đến `POST /api/voice/transcribe`. [api.js](../client/src/api.js) hiện chuyển mọi body sang JSON, nên bổ sung nhánh gửi Blob giữ cơ chế xác thực. Trong Express, xác thực và phân quyền trước khi dùng `express.raw` riêng cho route âm thanh, giới hạn đề xuất 2 MiB. Giữ giới hạn JSON 20 KB hiện có.
4. Express chuyển âm thanh đến dịch vụ nội bộ dự kiến `127.0.0.1:8002`. Nạp Whisper một lần, đặt `device="cpu"`, `compute_type="int8"`, `language="vi"`. Kiểm tra thời lượng sau giải mã, không lưu audio hoặc nội dung vào log. Nếu im lặng, trả lời “Mình chưa nghe rõ” và giữ nguyên bản nháp. Kiểm tra riêng câu trả lời ngắn để tránh bộ lọc im lặng loại mất “có” hay “ừ”.
5. Điền bản chép lời vào ô nhập, cho người dùng sửa rồi gửi vào cùng `/api/nlp/assist`. Nếu thiếu quyền mic, sai định dạng hoặc dịch vụ nhận dạng gặp lỗi thì tiếp tục nhập bằng bàn phím.

**Mốc hoàn thành** — Cùng một nội dung sau khi sửa phải cập nhật bản nháp giống nhau dù nhập bằng giọng nói hay bàn phím.

### Bước 3 · Đọc phản hồi và xác nhận đặt phòng

- Windows của máy phát triển có mục giọng `MSTTS_V110_viVN_An`. Khi chạy thực tế, kiểm tra danh sách qua [getVoices()](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices) và cập nhật khi có `voiceschanged`. Ưu tiên giọng `vi-VN` có [localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService) để đọc tại máy. Nếu không có, hiển thị chữ và thông báo không có giọng đọc cục bộ.
- Cho phép tắt tiếng, dừng đọc và nghe lại. Ngắt đọc trước khi mở mic. Chỉ nhận kết quả của lượt mới nhất, bỏ kết quả về muộn sau khi hủy hoặc đặt lại.
- Đọc rõ mã phòng, ngày, giờ và sĩ số. Ví dụ “P3, 14:30” đọc là “phòng P ba, mười bốn giờ ba mươi”. Các thiết bị suy ra phải được xác nhận trước khi trở thành điều kiện bắt buộc.
- Người dùng xem lại [BookingModal](../client/src/components/BookingModal.jsx) và bấm **Gửi yêu cầu**. Backend kiểm tra lại lịch và thiết bị bắt buộc. Nếu phòng vừa bị chiếm, giữ yêu cầu gốc và mở phương án thay thế. Chỉ thông báo đã gửi khi API tạo đơn thành công.

## 3. Kịch bản nghiệm thu đề xuất

| Tình huống | Kết quả mong đợi |
|---|---|
| “Mai 20 bạn train CNN từ 2 giờ chiều” → “Một tiếng rưỡi” | Giữ sĩ số và ngày, tính 14:00–15:30, hỏi có cần GPU |
| “Không cần GPU, dùng Colab” | Bỏ yêu cầu GPU, vẫn cho phép phòng có sẵn GPU |
| P1 đã duyệt 08:00–10:00, yêu cầu 35 người 09:00–11:00 có máy chiếu | Nếu trống, ưu tiên P2 cùng giờ hoặc P1 10:00–12:00 khi cho phép dịch giờ |
| Nghe nhầm “mười lăm” thành “năm mươi” | Cho sửa 50 thành 15 trước khi xử lý. Không tự gửi đơn |
| Từ chối mic, mất giọng đọc, dừng thu giữa chừng | Tiếp tục bằng văn bản, không mất bản nháp |

Khi được phép kiểm thử, đo riêng thời gian chép lời, thời gian Qwen xử lý và thời gian đến lúc bắt đầu đọc. Với các câu có ngày, giờ, sĩ số, mã phòng hoặc phủ định, ghi tỷ lệ nhận đúng từng trường trước khi người dùng sửa. Dùng câu tự nói có sự đồng ý, tách khỏi bộ test văn bản đã khóa.
