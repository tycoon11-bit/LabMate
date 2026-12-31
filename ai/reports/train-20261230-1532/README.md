# LabMate · Đánh giá trên tập dev ngày 30/12/2026

**Adapter cuối đúng 48/100 lượt, tăng 43 điểm phần trăm so với Qwen gốc trên cùng bài chấm.** Cả bốn nhóm tác vụ và độ hợp lệ của cấu trúc đều dưới [ngưỡng nghiệm thu](../../../docs/05_SPEC_FINE_TUNING_AI.md). Chưa nên dùng kết quả của model để tự quyết định điều kiện đổi phòng hoặc mở tập test khóa.

## Kết quả theo từng lượt

| Chỉ số | Qwen gốc | Adapter bước 300 | Mục tiêu |
|---|---:|---:|---:|
| AI-01 · Hiểu điều kiện tìm lịch thay thế | 0/25 | 3/25 (12%) | ≥ 23/25 |
| AI-02 · Tư vấn thiết bị | 0/25 | 12/25 (48%) | ≥ 22/25 |
| AI-03 · Cập nhật bản nháp qua hội thoại | 5/40 | 27/40 (67,5%) | ≥ 36/40 |
| Mơ hồ hoặc ngoài phạm vi | 0/10 | 6/10 (60%) | ≥ 9/10 |
| Đúng theo tác vụ trên 100 lượt | 5/100 | 48/100 | — |
| Trung bình 4 tỷ lệ, trọng số bằng nhau | 3,13% | 46,88% | — |
| Đúng cấu trúc và các mảng thiết bị rời nhau | 17/100 | 94/100 | ≥ 99/100 |
| Khớp toàn bộ nhãn JSON, bỏ qua thứ tự thiết bị | 0/100 | 48/100 | — |
| Thời gian sinh trung vị (p50) | 6,307 giây | 2,917 giây | — |
| Thời gian sinh p95 | 9,945 giây | 5,687 giây | < 20 giây |

Cả 5 lượt Qwen gốc làm đúng đều được adapter xử lý đúng. Qwen gốc lặp lại dữ kiện đã có nên có thể tạo đúng trạng thái cuối dù JSON khác nhãn. Ví dụ ở `ask-9-0-2`, model thêm lại bộ IoT đã có trong bản nháp. Tỷ lệ 5/100 chỉ áp dụng cho Qwen gốc với prompt và hợp đồng JSON của LabMate.

[Bộ chấm](../../booking.py) yêu cầu đúng ý định. AI-01 và nhóm ngoài phạm vi so toàn bộ thay đổi, AI-02 so ba tập thiết bị, AI-03 so trạng thái sau khi cập nhật từ ngữ cảnh chuẩn. Với ngày không tồn tại, AI-03 so nhãn trích xuất. Mọi đầu ra không đúng schema, thiếu token kết thúc hoặc quá 20 giây đều tính sai. Không sửa JSON, không dùng regex bù lỗi.

## Ba lỗi ảnh hưởng trực tiếp đến người đặt

1. **Đổi phòng trái yêu cầu.** Cả 25 lượt đổi lịch đều nhận đúng ý định. Tuy nhiên, cả 5 biến thể “Bat buoc dung phong cu thoi” đều bật `lock_time` thay vì bật `lock_room`. Ở 4/5 lượt yêu cầu tìm khung giờ gần nhất trong một khoảng, model bỏ ít nhất một mốc. Có cả lỗi nhẹ như tự thêm `lock_room=false` khi không có khóa. Nếu coi khóa thiếu là false và chỉ so trạng thái sau khi gộp, có 7/25 lượt tương đương. Điểm chính thức vẫn là 3/25.
2. **Gợi ý thiết bị ngoài nhu cầu.** Trong AI-02, model khớp tập thiết bị bắt buộc ở 13/15 lượt có yêu cầu rõ, khớp các gợi ý suy từ mục đích ở 4/9 lượt có nhãn gợi ý. Ví dụ `advice2-9-2-1` đã hiểu “không cần máy tính” nhưng tự gợi ý TV cho buổi SQL. Trên cả 100 lượt, có 23 câu yêu cầu bỏ thiết bị, trong đó 18 câu có đầu ra hợp lệ và đúng tập cần bỏ.
3. **Thiếu dữ kiện ngay từ câu đầu.** Khi mỗi lượt được cấp bản nháp chuẩn, số lượt đúng từ lượt thứ nhất đến thứ tư lần lượt là 1/10, 10/10, 9/10 và 7/10. Ví dụ `edit-3-0-1` bị mất giờ kết thúc 13:30. Trong nhóm ngoài phạm vi, model nhận đúng 5/5 câu mơ hồ nhưng chỉ 1/5 yêu cầu gửi báo cáo tài chính.

Cả 100 đầu ra của adapter đều đọc được thành đối tượng JSON. Sáu lỗi schema gồm ba lỗi tư vấn thiết bị và ba lỗi hội thoại. Hai mã phòng sai, một trường `device` ngoài schema, một lượt chứa dữ kiện null sai kiểu và hai lượt sai cấu trúc ngày.

## Khi hội thoại tự nối ngữ cảnh

[Phát lại 10 hội thoại](dev-replay.json) từ bản nháp trống, mỗi hội thoại 4 lượt. Mỗi lượt sau nhận bản nháp và trường cần hỏi do lượt trước tạo ra, theo cùng quy tắc của [preview.py](../../preview.py) và ngày tham chiếu 03/11/2026. Giữ nguyên câu của người dùng theo kịch bản, kể cả khi câu hỏi đã đi chệch hướng. Đây là phép đo lỗi tích lũy, chưa mô phỏng việc người dùng chủ động sửa sai.

| Bản nháp trước mỗi lượt | Lượt 1 | Lượt 2 | Lượt 3 | Lượt 4 | Tổng |
|---|---:|---:|---:|---:|---:|
| Bản nháp chuẩn từ dev | 1/10 | 10/10 | 9/10 | 7/10 | 27/40 |
| Bản nháp từ đầu ra lượt trước | 1/10 | 1/10 | 1/10 | 1/10 | 4/40 |

**Chỉ 1/10 hội thoại đạt cả 4 lượt**, mã `ask-9-3`. Chỉ hội thoại này có bản nháp cuối khớp hoàn toàn. Ví dụ `edit-3-0` bị mất giờ kết thúc 13:30 ở lượt đầu. Lượt “Ừ” vốn xác nhận bảng trắng lại được dùng làm câu trả lời về thời lượng, khiến giờ kết thúc thành 14:00. Đến cuối, sĩ số vẫn là 20 dù đã sửa thành 14.

**Ưu tiên sửa trước lần đánh giá kế tiếp**

1. Bổ sung dữ liệu mới cho câu mở đầu có nhiều trường, nhất là khoảng giờ viết bằng “tới”, ngày tương đối và phòng do người dùng chọn. Chặn việc suy diễn thời lượng từ câu xác nhận ngắn.
2. Tạo cặp đối lập cho “giữ phòng”, “giữ giờ”, “ưu tiên” và “bắt buộc”, cả có dấu và không dấu. Kiểm tra không tự nới khóa hoặc bỏ giới hạn giờ.
3. Bổ sung tình huống phủ định thiết bị và ngoài phạm vi. Tăng số nhóm câu độc lập. Không chép các câu dev vào train.

## Phạm vi và cách tái hiện

- Dùng [100 lượt dev](../../data/booking-v1/dev.jsonl) thuộc 13 nhóm khuôn tổng hợp. Các câu cùng khuôn có liên quan với nhau. Kết quả chưa phản ánh tỷ lệ thành công trên người dùng thực. Bài chấm đo cách hiểu yêu cầu, chưa kiểm tra thuật toán trả danh sách phòng hay lịch trống trên SQLite.
- Dùng Qwen2.5-3B-Instruct 4-bit NF4 trên RTX 4050 Laptop, cùng [prompt](../../../docs/ai/system.vi.txt), greedy, tối đa 160 token trả lời. Mỗi bản chạy ba lượt làm nóng ngắn trước khi bấm giờ. Thời gian chỉ gồm suy luận và nhận token, chưa gồm khởi động, HTTP, tra lịch hay giao diện.
- [Thông tin lần chạy](settings.json) · [Đầu ra adapter](dev-final.json) · [Đầu ra Qwen gốc](dev-base.json) · [52 câu sai và nhãn mong đợi](dev-errors.csv)

Muốn tái hiện, dùng thư mục đầu ra mới chưa tồn tại. Lệnh thứ hai dùng lại đúng phiên đã chấm ở lệnh đầu.

```powershell
$python = 'D:\migra-ai\venv\Scripts\python.exe'
$run = 'D:\migra-ai\runs\labmate-v1\train-20261230-1532'
$out = 'ai\runs\dev-repeat'
& $python -B -u ai/compare_dev.py $run --out $out
& $python -B -u ai/compare_dev.py $run --out $out --replay
```
