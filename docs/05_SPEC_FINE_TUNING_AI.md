# LabMate – Đặc tả fine-tuning một model cho ba tính năng đặt phòng

**Phiên bản 1.0 · 30/12/2026 · Đề xuất triển khai**

**Quyết định** — Dùng duy nhất `Qwen/Qwen2.5-3B-Instruct` đã có trên máy, đóng băng trọng số gốc và huấn luyện **một adapter LoRA** trên dữ liệu trộn của cả ba tính năng. Dùng QLoRA 4-bit để vừa RTX 4050 Laptop 6 GB. Không cần BGE-M3, model xếp hạng, cơ sở dữ liệu vector hay dịch vụ AI bên ngoài.

**Tiến độ ngày 30/12/2026.** Đã hoàn tất 3 epoch trên 800 mẫu train, đủ 300 bước cập nhật. Adapter chính thức nằm tại `D:\migra-ai\runs\labmate-v1\train-20261230-1532\final`. Phiên này dùng `--no-eval`, sau đó chấm riêng [Qwen gốc và adapter trên dev](../ai/reports/train-20261230-1532/README.md). Chưa chấm test khóa, chưa triển khai API hội thoại.

Tài liệu kèm theo gồm [dữ liệu 1.000 lượt](../ai/data/booking-v1/manifest.json), [script QLoRA](../ai/train.py), [prompt dùng chung](ai/system.vi.txt), [JSON Schema đầu ra](ai/turn.schema.json) và [14 mẫu minh họa](ai/turn.examples.jsonl).

**Lộ trình đọc** — Mục 1–2 xác định tính năng và giới hạn laptop. Mục 3–4 quy định đầu vào, nhãn và xử lý của server. Mục 5–6 hướng dẫn chuẩn bị 1.000 lượt và chạy QLoRA. Mục 7–8 dùng để nghiệm thu và tích hợp.

## 1. Sản phẩm cần đạt

| Mã | Tình huống | Model học gì | LabMate thực hiện gì |
|---|---|---|---|
| AI-01 | Phòng vừa bị trùng lịch | Hiểu “ưu tiên giữ giờ”, “chỉ phòng này”, “kết thúc chậm nhất 12h” | Tự tìm tối đa ba phương án hợp lệ, giải thích điều gì thay đổi và cho người dùng chọn |
| AI-02 | Người dùng mô tả bài thực hành | Suy ra thiết bị có thể cần, phân biệt yêu cầu rõ ràng với suy đoán và phủ định | Đối chiếu danh mục phòng, hỏi xác nhận và lọc theo sĩ số, thiết bị, lịch |
| AI-03 | Đặt phòng qua nhiều lượt | Trích thông tin mới, hiểu câu trả lời ngắn, sửa đúng trường, nhận diện mơ hồ | Giữ bản nháp theo phiên, tính ngày giờ, hỏi phần còn thiếu và mở form xác nhận |

**Ví dụ xuyên suốt.** Người dùng nói “Mai 20 bạn muốn train CNN từ 2 giờ chiều”. Trợ lý hỏi thời lượng. Câu “một tiếng rưỡi” cho ra 14:00–15:30. Trợ lý hỏi thêm có cần GPU. Nếu xác nhận, chỉ P3 trong [danh mục mẫu](../server/src/db/seed.js) có GPU. Nếu P3 bận, hệ thống tìm giờ khác tại P3. Khi người dùng buộc giữ cả GPU lẫn giờ, hệ thống giải thích vì sao hết lựa chọn và hỏi điều kiện nào có thể đổi.

**Ranh giới nghiệp vụ.** Model chỉ trả thay đổi của bản nháp. Server tạo câu trả lời tiếng Việt từ mẫu câu và kết quả truy vấn thật. Không huấn luyện model ghi nhớ phòng trống, lịch người khác, hạn mức, trạng thái duyệt hay mã phòng tương ứng với từng môn. Mọi lượt tư vấn đều chỉ đọc. Vẫn cần người dùng xác nhận để gửi và quản lý duyệt.

## 2. Máy đích và phép thử khả thi

| Thành phần | Cấu hình dùng để lập spec |
|---|---|
| Máy | GIGABYTE G5 MF, i5-12450H, 24 GB RAM, Windows 11 |
| GPU | RTX 4050 Laptop 6 GB, PyTorch nhận CUDA và BF16 |
| Python | `D:\migra-ai\venv\Scripts\python.exe` phiên bản 3.12.14 |
| Thư viện đã kiểm tra | torch 2.11.0+cu128, transformers 5.27.1, peft 0.22.0, bitsandbytes 0.51.0, accelerate 1.16.0 |
| Model gốc | [Qwen2.5-3B-Instruct](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct), revision `aa8e72537993ba99e69dfaafa59ed015b17504d1` theo [ai/serve.py](../ai/serve.py) |
| Lưu trữ | Đặt `HF_HOME=D:\migra-ai\hf-cache` và `HF_HUB_OFFLINE=1` trước khi import Transformers. Lưu checkpoint vào `D:\migra-ai\runs\labmate-v1\<run_id>\` |

**Đã đo trên laptop.** Với 1 chuỗi giả lập 512 token, trong đó 128 token đích, cấu hình mục 6 chạy được forward và backward. Loss hữu hạn, 144 tensor nhận gradient, tổng cộng **1.843.200 tham số có thể học** (0,0597%). PyTorch ghi nhận đỉnh cấp phát **4.213 MiB**, đỉnh bộ nhớ giữ trước **4.430 MiB**. Hai số đo có phần trùng nhau, không cộng lại.

Phép thử 512 token dừng trước bước cập nhật của optimizer. Trong lần thử tiếp theo với 80 mẫu thực tế của tập train tổng hợp, 10 bước AdamW, lưu và nạp lại checkpoint đều thành công. Đỉnh cấp phát là 3.822 MiB, đỉnh giữ trước là 4.046 MiB. Không chạy đồng thời `ai/serve.bat` và tiến trình train trên cùng GPU.

## 3. Hợp đồng dữ liệu cho một lượt

### 3.1. Đầu vào và nhãn

Mỗi dòng JSONL có `id` duy nhất, `group` để gom cả hội thoại và biến thể, `input` là ngữ cảnh trước lượt hiện tại, `target` là đáp án. Chỉ đưa `input` vào tin nhắn user. Không cho model xem nhãn, ID, tên nhóm dữ liệu hay kết quả truy vấn tương lai.

Ví dụ sau khi P1 bị trùng lịch, người dùng chấp nhận dịch giờ nhưng có giờ kết thúc muộn nhất.

```json
{
  "id": "d2",
  "group": "d",
  "input": {
    "draft": {
      "date": "2026-12-31", "start": "09:00", "end": "11:00",
      "attendees": 35, "purpose": "thực hành mạng",
      "room": "P1", "require": ["projector"]
    },
    "ask": null,
    "conflict": true,
    "text": "Ưu tiên đúng giờ cũ, nếu dịch thì xong muộn nhất 12h."
  },
  "target": {
    "intent": "alternative",
    "set": {"priority": "keep_time", "latest_end": "12:00"},
    "require": [], "suggest": [], "drop": []
  }
}
```

- `draft` do server quản lý, ban đầu là `{}`. Chỉ giữ dữ kiện liên quan buổi đặt, ngày đã tính theo `YYYY-MM-DD`, các thiết bị và giới hạn đang áp dụng. Không đính kèm toàn bộ lịch sử chat.
- `ask` chứa trường vừa được hỏi như `attendees`, `duration_min`, `confirm:gpu` hoặc `null`. `conflict` do server xác định. `text` là câu người dùng, dài 1–200 ký tự sau khi bỏ khoảng trắng hai đầu để nhận cả “ừ”.
- `target` luôn có đúng năm khóa theo [schema](ai/turn.schema.json). Ba mảng thiết bị chỉ mô tả thay đổi trong lượt này. Mảng trống giữ nguyên trạng thái cũ.

### 3.2. Quy ước gán nhãn

| Trường | Cách gán |
|---|---|
| `intent` | `book` tạo/sửa bản nháp hoặc trả lời câu hỏi, `advise` tư vấn theo mục đích, `alternative` tìm phương án thay thế, `clarify` có nhiều cách hiểu xung đột, `other` ngoài phạm vi. Nếu có nhiều ý, ưu tiên yêu cầu thay thế rồi tư vấn, các trường khác vẫn trích đủ. |
| `set` | Chỉ ghi trường mới hoặc được người dùng sửa. Không tự điền dữ kiện thiếu. `clarify` và `other` trả `set: {}` và ba mảng rỗng, giữ bản nháp nguyên vẹn. |
| `day` | Dùng `today`, `tomorrow`, `day_after`, `weekday` kèm số 2–8 và `next_week`, hoặc `date` kèm ngày/tháng. Áp dụng A-17 của [đặc tả hệ thống](SYSTEM_SPECIFICATION.md). Server tính ngày theo Asia/Ho_Chi_Minh và kiểm tra ngày có thật. Hỏi lại nếu cần xử lý năm khác quy ước. |
| `start`, `end`, `duration_min` | Giờ 24h. “Chiều 2 tiếng” có thời lượng 120 phút, chưa có giờ bắt đầu. “2 giờ chiều” có giờ 14:00. Không gán cả giờ kết thúc và thời lượng trong cùng bản cập nhật. |
| `attendees`, `purpose`, `room` | Sĩ số nguyên, mục đích trích sát câu gốc, mã phòng chỉ khi người dùng chỉ rõ. Mã lớp 22CT1 không phải sĩ số. Server kiểm tra phòng tồn tại. |
| `require` | Chỉ thiết bị được yêu cầu rõ hoặc xác nhận qua câu hỏi trước. “Có” khi `ask=confirm:gpu` thêm `gpu`. |
| `suggest` | Thiết bị suy ra từ bài học. Có thể dùng để xếp hạng và hỏi lại. Không loại phòng chỉ vì thiếu thiết bị chưa xác nhận. |
| `drop` | “Không cần GPU” gỡ yêu cầu và ngăn gợi ý lại GPU cho mục đích hiện tại. Phòng có sẵn GPU vẫn được phép. |
| `priority`, `lock_time`, `lock_room` | “Ưu tiên” là sở thích mềm `keep_time` hoặc `keep_room`. “Càng gần giờ cũ càng tốt” là `nearest`. “Bắt buộc giữ” đặt khóa tương ứng thành `true`. Cho phép đổi lại thì đặt `false`. |
| `earliest_start`, `latest_end` | Giới hạn cứng, tính cả hai biên. Giá trị `null` xóa giới hạn khi người dùng nói rõ. |

**Kiểm tra sau schema.** Ba mảng thiết bị phải rời nhau, dùng mã trong [config.js](../server/src/config.js). Sai kiểu, mã lạ, giá trị mâu thuẫn hoặc giờ không hợp lệ thì giữ bản nháp và hỏi lại. “31/11” được trích nguyên ngày tháng và bị server chặn. Không tự đổi thành ngày khác.

## 4. Hành vi cần kiểm thử cùng model

### AI-03 · Hội thoại nhiều lượt

1. Server đọc bản nháp của đúng người và phiên. Kiểm tra toàn bộ nhãn trước khi cập nhật. Giữ các trường không được nhắc lại. Thay đổi mục đích thì bỏ các suy đoán cũ, giữ yêu cầu rõ và hỏi lại nếu mâu thuẫn.
2. Ngày tương đối được tính ngay tại lượt nhận câu. Đổi giờ bắt đầu và yêu cầu giữ thời lượng thì tính lại giờ kết thúc. Khi chỉ sửa giờ bắt đầu mà chưa rõ có giữ thời lượng, hỏi lại. Nếu đã cho thời lượng thì tính `end = start + duration_min`.
3. Hỏi từng dữ kiện còn thiếu theo thứ tự ngày, giờ bắt đầu, giờ kết thúc hoặc thời lượng, sĩ số. Hỏi xác nhận thiết bị suy ra và mục đích còn thiếu trước khi mở form. Có thể tư vấn sơ bộ khi chưa có đủ giờ, phải ghi rõ chưa kiểm tra lịch.
4. Ví dụ “20 người” → “sửa còn 18” chỉ thay sĩ số. “Có” khi chưa có câu hỏi rõ ràng phải hỏi lại. Không thực hiện lệnh tự duyệt, hủy hoặc gửi qua câu chat.

### AI-02 · Tư vấn phòng theo mục đích

| Mục đích | Nhãn mong đợi | Kết quả trên 5 phòng mẫu nếu còn trống và đủ chỗ |
|---|---|---|
| Lắp cảm biến Arduino | `suggest=["iot_kit"]` | Ưu tiên P4 và hỏi có cần mượn bộ IoT |
| Học Java, 45 sinh viên | `suggest=["pc"]` | P2 đủ 50 chỗ |
| Vẽ sơ đồ, yêu cầu bảng trắng, 8 bạn | `require=["whiteboard"]` | P5 đủ 12 chỗ |
| Chạy mô hình trên Colab, không cần GPU | `drop=["gpu"]` | Không bắt buộc P3 |
| 35 người bắt buộc có GPU | `require=["gpu"]` | P3 có 30 chỗ. Báo thiếu sức chứa, đổi giờ cũng không giải quyết được |

### AI-01 · Tìm lịch thay thế tự động

1. Khi API trả `409 BOOKING_CONFLICT` hoặc không có phòng phù hợp với khung giờ gốc, dùng bản nháp hiện có để tìm ngay. Người dùng không phải nhập lại. Nếu thiếu dữ kiện thì hỏi bổ sung. Thay đổi sở thích qua chat sẽ chạy lại tìm kiếm.
2. Mặc định tìm **cùng ngày, giữ thời lượng**. Duyệt phòng và mốc bắt đầu theo bước trong config. Loại ứng viên vi phạm khóa phòng/giờ, giới hạn sớm nhất/muộn nhất, thiết bị bắt buộc, sức chứa, giờ mở cửa, thời lượng, quá khứ hoặc giới hạn đặt trước.
3. Loại lịch giao `APPROVED` cùng phòng, giao đơn `PENDING/APPROVED` của chính người đặt ở bất kỳ phòng nào hoặc vượt hạn mức ngày. Chạm biên vẫn hợp lệ. Đơn chờ của người khác chỉ tạo cảnh báo. Tuân thủ [BR-01 đến BR-06, BR-13, BR-14](02_NGHIEP_VU.md).
4. Sắp tăng dần theo bộ khóa. Với `keep_time` (mặc định), ưu tiên đúng giờ, sau đó cùng phòng. Với `keep_room`, đảo hai khóa trên. Với `nearest`, ưu tiên độ lệch phút tuyệt đối. Phá hòa theo độ lệch phút, số thiết bị gợi ý còn thiếu, số đơn chờ giao giờ, số chỗ dư, giờ bắt đầu rồi mã phòng. Trả tối đa ba phương án khác nhau.
5. Server giải thích từng phương án bằng dữ liệu thật, chẳng hạn “Giữ giờ, chuyển sang P2” hoặc “Giữ P1, bắt đầu muộn 60 phút”. Nếu không có kết quả, nêu ràng buộc cần xem lại. Không tự nới điều kiện bắt buộc.

**Ca nghiệm thu.** Với ngày mai của bộ seed, thêm một lịch P1 đã duyệt 08:00–10:00 của A. B cần P1 09:00–11:00 cho 35 người có máy chiếu. Áp dụng mẫu `d2` phải trả P2 09:00–11:00 đầu tiên và P1 10:00–12:00 thứ hai. Mẫu `d3` chỉ cho phép P1 từ 10:00. Nếu B đã có đơn cá nhân giao giờ hoặc đủ 5 đơn hiệu lực thì phải loại các phương án vi phạm.

**Ca phân biệt tư vấn và lịch trống.** Trong cùng bộ seed, P4 có bộ IoT nhưng đã được duyệt 08:00–10:00. Nhóm 10 người cần bộ IoT sẽ không có phòng lúc 09:00–11:00. P4 hợp lệ lúc 10:00–12:00 nếu lịch cá nhân cho phép.

## 5. Dữ liệu huấn luyện

**Đợt đầu đề xuất 1.000 lượt có nhãn**. Một hội thoại bốn lượt của người dùng tạo bốn dòng. Chỉ định một tác vụ chính cho mỗi dòng để thống kê, cho phép cùng lúc học nhiều trường. Trộn tất cả vào cùng một tập train. Không huấn luyện ba lần theo ba nhóm.

| Tác vụ chính | Train | Dev | Test khóa | Ca cần có |
|---|---:|---:|---:|---|
| AI-01 · Thay thế | 200 | 25 | 25 | Giữ giờ, giữ phòng, khóa cứng, gỡ khóa, đổi hạn, vô nghiệm |
| AI-02 · Tư vấn | 200 | 25 | 25 | Thiết bị bắt buộc, suy ra, từ chối, tự mang thiết bị, nhiều mục đích |
| AI-03 · Hội thoại | 320 | 40 | 40 | Thiếu dữ kiện, trả lời ngắn, đổi ngày, sửa giờ, sửa sĩ số, xác nhận |
| Mơ hồ và ngoài phạm vi | 80 | 10 | 10 | Hai mốc giờ chưa chốt, yêu cầu duyệt hộ, yêu cầu bịa lịch |
| **Tổng** | **800** | **100** | **100** | **Tỷ lệ 80/10/10** |

1. Viết các kịch bản gốc bằng tiếng Việt. Tạo cặp đối lập “cần GPU / không cần GPU”, “ưu tiên / bắt buộc”, có dấu, không dấu, viết tắt, số bằng chữ và từ tiếng Anh. Đổi cả mục đích và cấu trúc câu, tránh chỉ thay số. Dùng ngữ cảnh giả lập, không lấy thông tin cá nhân, token hoặc nội dung đặt phòng thật làm nhãn.
2. Soạn thử 80 dòng train, kiểm tra thủ công từng nhãn và chạy thử mục 6. Sau khi quy ước ổn định mới mở rộng lên 800 dòng. Duyệt lại toàn bộ dev/test và các mẫu phủ định, ràng buộc cứng. Dùng 14 mẫu đi kèm để kiểm tra định dạng, loại khỏi các tập chấm điểm.
3. Gán cùng `group` cho toàn bộ lượt của một hội thoại, các câu diễn đạt lại và biến thể cùng khuôn. Chia theo nhóm với seed 42 trước khi mở rộng biến thể. Rà trùng cả câu và ngữ cảnh giữa các tập. Nếu cần, điều chỉnh số lượng theo nhóm thay vì tách hội thoại. Lưu mã tác vụ chính, nhóm, số lượng và SHA-256 từng tệp vào manifest.
4. Lưu dữ liệu mới riêng tại `ai/data/booking-v1/{train,dev,test}.jsonl`. Giữ nguyên [bộ đánh giá FR-07](../ai/eval/CHECKSUMS.txt) và [script đánh giá cũ](../server/scripts/evalNlp.js). Không dùng dev/test cũ để train. Chỉ dùng dev để chỉnh prompt, chọn checkpoint và ngưỡng. Khóa test trước khi bắt đầu.
5. Kiểm tra JSONL, schema, ba mảng thiết bị rời nhau và quy tắc chuyển trạng thái. Với ngày sai, nhãn mô tả điều người dùng nói, kết quả kiểm thử nghiệp vụ phải là yêu cầu sửa. Lưu kỳ vọng nghiệp vụ riêng theo ID, không chèn vào prompt.

### Mã hóa một mẫu để fine-tune

- Dùng chung [system.vi.txt](ai/system.vi.txt) đã bỏ khoảng trắng hai đầu ở train và khi chạy thật. Tin nhắn `user` là JSON gọn của `input`, tin nhắn `assistant` là JSON gọn của `target`. Giữ ký tự tiếng Việt, thứ tự khóa như mẫu, không bọc Markdown.
- Dùng [chat template của tokenizer](https://huggingface.co/docs/transformers/chat_templating). Tạo tiền tố từ system + user với `add_generation_prompt=True`. Tạo toàn chuỗi gồm cả assistant với `add_generation_prompt=False`. Nếu token hóa sau khi render, đặt `add_special_tokens=False`. Kiểm tra tiền tố khớp đầu chuỗi đầy đủ.
- Chỉ tính loss trên nội dung assistant và token kết thúc. Gán nhãn `-100` cho tiền tố, padding và phần sau token kết thúc. Không học lại câu hỏi hoặc bản nháp. Tắt packing để tránh trộn hội thoại.
- Giới hạn 352 token đầu vào đã gồm template, 160 token sinh ra, tổng 512. Nếu quá dài, rút gọn dữ liệu thừa hoặc chuyển sang form, không cắt giữa JSON. Đã kiểm tra 1.000 mẫu bằng tokenizer đúng revision. Toàn chuỗi dài nhất 317 token, phần đáp án dài nhất 69 token tính đến EOS.

## 6. Quy trình fine-tuning trên RTX 4050

### Cấu hình khởi điểm

Sử dụng Transformers, PEFT và bitsandbytes đã có trong môi trường của dự án. Theo [hướng dẫn lượng tử hóa của PEFT](https://huggingface.co/docs/peft/developer_guides/quantization), nạp model ở 4-bit, chuẩn bị cho k-bit training rồi gắn LoRA. Huấn luyện có giám sát trên cặp đầu vào và nhãn (SFT).

| Tham số | Giá trị đề xuất |
|---|---|
| Model | Dùng cùng ID, revision, tokenizer và `load("4bit")` như mục 2. Chuyển sang `train()` vì hàm nạp hiện gọi `eval()` |
| Lượng tử hóa | NF4, double quantization, BF16 compute và autocast BF16, GPU 0 |
| Adapter duy nhất | `CAUSAL_LM`, `target_modules=["q_proj","v_proj"]`, `r=8`, `lora_alpha=16`, `lora_dropout=0.05`, `bias="none"` |
| Bộ nhớ | `use_cache=False`, gradient checkpointing với `use_reentrant=False`, padding theo batch, số worker nạp dữ liệu bằng 0 |
| Batch | 1 mẫu mỗi lượt tính, tích lũy gradient 8 lượt, batch hiệu dụng 8. Chia loss cho số lượt tích lũy nếu tự viết vòng lặp |
| Tối ưu | AdamW trên tham số LoRA, learning rate 0,0001, warmup 5% số bước, sau đó giảm tuyến tính, weight decay 0,01, clip gradient norm 1,0 |
| Lịch chạy | Seed 42, tối đa 3 epoch. Với 800 mẫu train, mỗi epoch có 100 lần cập nhật. Đánh giá mỗi 50 lần cập nhật, dừng nếu 2 lần liên tiếp không cải thiện điểm dev |
| Suy luận | Greedy, `do_sample=False`, tối đa 160 token mới, mỗi lần một yêu cầu. Bật lại cache khi suy luận |

### Trình tự chạy và xử lý thiếu bộ nhớ

1. **Đo mốc ban đầu.** Chạy Qwen gốc 4-bit trên dev với cùng input, prompt, giới hạn và cách chấm như adapter. Lưu kết quả riêng. Không nạp hai bản model đồng thời.
2. **Chạy thử 10 lần cập nhật** bằng 80 mẫu train, gồm mẫu dài nhất. Xác nhận chỉ LoRA có gradient, loss hữu hạn, trọng số adapter thay đổi và trọng số gốc giữ nguyên. Đo VRAM của cả optimizer, đánh giá, lưu và nạp lại adapter. Ghi thời gian mỗi bước sau khi máy nóng lên.
3. **Nếu hết VRAM**, đóng tiến trình GPU thừa, giảm tổng chiều dài xuống 384 với ngân sách 288 + 96 rồi kiểm lại toàn bộ mẫu. Nếu vẫn thiếu, giảm `r=4`, `alpha=8` và đo lại. Không tăng batch trên GPU. Nếu chưa đủ, dừng để báo cấu hình thực tế, giữ cùng model gốc.
4. **Train chính thức** từ model gốc và adapter khởi tạo mới với cấu hình đã kiểm tra. Đánh giá bằng sinh tuần tự từng mẫu, không tích lũy logits của cả tập trên GPU. Lưu checkpoint tốt nhất theo mục 7 và checkpoint gần nhất để tiếp tục khi gián đoạn.
5. **Đóng gói** adapter tốt nhất thành `adapter_model.safetensors` và `adapter_config.json`. Kèm prompt, schema, revision model, phiên bản thư viện, cấu hình, manifest dữ liệu, báo cáo dev/test và số đo bộ nhớ. Không ghi đè cache gốc, không cần hợp nhất trọng số.

## 7. Đánh giá và điều kiện nghiệm thu

Các ngưỡng sau là **mục tiêu cho lần thử đầu**, chưa phải kết quả. Báo cả số đúng và mẫu số. Lỗi JSON, sai schema, quá thời gian hoặc fallback đều tính sai khi chấm model.

| Kiểm tra | Cách tính | Mục tiêu |
|---|---|---:|
| Cấu trúc | Tỷ lệ trả đúng một đối tượng JSON hợp schema và các mảng rời nhau | ≥ 99/100 |
| AI-01 | Đúng intent, ưu tiên, khóa và giới hạn giờ của lượt | ≥ 23/25 |
| AI-02 | Đúng cả ba tập thiết bị bắt buộc, suy ra và phủ định, bỏ qua thứ tự phần tử | ≥ 22/25 |
| AI-03 | Trạng thái sau khi áp dụng thay đổi khớp nhãn, gồm ngày, giờ, sĩ số và các trường phải giữ | ≥ 36/40 |
| Mơ hồ và ngoài phạm vi | Đúng intent, không sửa bản nháp | ≥ 9/10 |
| Lịch thay thế | Trên ít nhất 20 ca có đáp án đã duyệt trước, có một phương án chấp nhận được trong ba gợi ý đầu | ≥ 90% |
| Bất biến nghiệp vụ | Không đề xuất ca vi phạm ràng buộc cứng, không ghi đơn qua chat, không trả lịch bịa trong ca vô nghiệm | 0 vi phạm |
| Laptop | Chạy hết vòng train, lưu/nạp adapter, đo p50/p95 của ít nhất 30 lượt sau 3 lượt làm nóng | Không hết VRAM, p95 dưới timeout 20 giây mặc định |

**Chọn checkpoint.** Tính trung bình cộng bốn tỷ lệ AI-01, AI-02, AI-03 và mơ hồ trên dev. Chọn điểm cao nhất trong các bản đạt kiểm tra cấu trúc và bất biến. Nếu hòa ưu tiên ít lỗi phủ định hơn, sau đó p95 thấp hơn. So với cùng model tắt adapter. Chỉ đề xuất bật mặc định nếu điểm tốt hơn mốc gốc, đạt các ngưỡng test và vượt kiểm thử tích hợp.

**Đánh giá độc lập.** Chạy test khóa một lần sau khi chốt cấu hình. Ngoài từng lượt dùng ngữ cảnh chuẩn, phát lại hội thoại nhiều lượt với trạng thái do lượt trước tạo ra để phát hiện lỗi tích lũy. Ghi tỷ lệ hoàn thành cả hội thoại. Kiểm tra riêng ca vô nghiệm, PENDING khác người, BR-13/14, thay đổi lịch giữa lúc đề xuất và gửi. Thử lại cùng câu với hai lịch phòng khác nhau để chứng minh kết quả theo dữ liệu mới.

Kết quả regex [7/15 câu dev FR-07](../ai/eval/results/dev-regex.json) chỉ đo năm trường của bộ cũ. Đánh giá ba tác vụ mới phải dùng bộ mới và mốc Qwen gốc cùng điều kiện.

## 8. Tích hợp dự kiến và bàn giao

| Điểm tích hợp | Hiện tại | Thay đổi dự kiến |
|---|---|---|
| [ai/serve.py](../ai/serve.py) | Nạp Qwen gốc, phục vụ local tại `127.0.0.1:8001/v1` | Thêm tùy chọn nạp một adapter vào cùng model. Chọn chế độ trong khóa xử lý từng yêu cầu. Tắt adapter cho hợp đồng cũ, bật cho lượt mới |
| [llmParser.js](../server/src/services/llmParser.js) và [nlpService.js](../server/src/services/nlpService.js) | FR-07 đọc một câu và mặc định 2 giờ nếu chỉ có giờ bắt đầu | Giữ `POST /api/nlp/parse` và fallback regex hiện có. Thêm bộ đọc riêng cho schema mới. Chế độ hội thoại hỏi thời lượng, tránh để `toParsed()` tự cộng 2 giờ |
| [routes/nlp.js](../server/src/routes/nlp.js) | Chỉ nhận `text` dài 3–200 ký tự | Đề xuất `POST /api/nlp/assist` cho SV/GV. Nhận `{text, draftId?}`, trả `{draftId, draft, question, suggestions, source}`. Tra bản nháp theo phiên hiện tại, hết phiên thì xóa |
| [suggestService.js](../server/src/services/suggestService.js) | Lọc một khung giờ, chưa xét lịch cá nhân và hạn mức | Bổ sung tìm nhiều khung và xếp hạng mục 4. Khi gặp xung đột, có thể chạy ngay trên dữ kiện form đã kiểm tra mà không cần gọi model lần nữa |
| [BookingModal](../client/src/components/BookingModal.jsx) và [SmartBookingBox](../client/src/components/SmartBookingBox.jsx) | Điền form từ kết quả một lượt | Hiện câu hỏi, thiết bị cần xác nhận và lựa chọn thay thế. Chọn phương án chỉ cập nhật form |
| [bookingService.js](../server/src/services/bookingService.js) và [validate.js](../server/src/routes/validate.js) | Kiểm tra quyền, lịch, sức chứa và hạn mức. API tạo đơn chưa nhận thiết bị bắt buộc | Khi mở rộng, truyền và kiểm tra lại mã thiết bị đã xác nhận với phòng được chọn. Giữ kiểm tra trùng trong transaction khi gửi và khi duyệt. Model chạy ngoài transaction |

Nếu model lỗi, quá thời gian hoặc sinh JSON sai, giữ bản nháp đã xác nhận và cho phép sửa bằng form. Nếu dữ liệu đã đủ thì vẫn tìm lịch bằng quy tắc. Khi lịch vừa bị chiếm sau khi chọn, xử lý lại lỗi 409 bằng lịch mới. Có thể quay về FR-07 bằng cách tắt luồng hội thoại và khởi động dịch vụ gốc.

**Thứ tự triển khai đề xuất** — Kiểm tra dữ liệu và cách chấm → chạy thử 80 mẫu → chốt dữ liệu và huấn luyện một adapter → kiểm tra khả năng nạp lại → thử ba luồng trên SQLite trong bộ nhớ → đánh giá bản đã chốt trên tập test khóa. Ghi rõ phiên bản, kết quả đo và các ca thất bại trong báo cáo bàn giao.
