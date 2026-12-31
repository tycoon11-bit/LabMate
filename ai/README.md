# LabMate · Huấn luyện một adapter QLoRA trên Windows

Dùng chung Qwen2.5-3B-Instruct cho ba tác vụ trong [đặc tả](../docs/05_SPEC_FINE_TUNING_AI.md). Model học cách hiểu câu tiếng Việt và cập nhật bản nháp. Server sẽ kiểm tra thiết bị, lịch và quyền. Phần này chưa thay đổi dịch vụ đặt phòng.

## Chạy tại thư mục gốc dự án

Máy đã có Python 3.12, CUDA và model gốc trong cache. Dùng PowerShell, mỗi lệnh dưới đây là một bước độc lập.

| Lệnh | Chức năng |
|---|---|
| `.\ai\train.bat check` | Kiểm tra tái tạo dữ liệu V1 và V2, SHA-256, schema, số token và unit test. Không huấn luyện. |
| `.\ai\train.bat smoke` | Cập nhật thử 10 bước trên 80 dòng train khác nhau, có dòng dài nhất. Kiểm tra đóng băng, gradient, checkpoint và sinh một đáp án thử. |
| `.\ai\train.bat train --no-eval` | Huấn luyện đủ số epoch trên tập train, không chấm baseline, dev hoặc test. Lưu adapter cuối để người dùng xem trước. |
| `.\ai\train.bat train` | Bắt đầu phiên chính thức mới. Chấm Qwen gốc trên dev, sau đó train tối đa 3 epoch. |
| `.\ai\train.bat train --compact --rank 4` | Cấu hình dự phòng nếu thiếu VRAM. Giảm độ dài xuống 288 + 96 và rank xuống 4. |

Tắt tiến trình `ai\serve.bat` đang dùng GPU trước khi chạy. Mặc định [train.bat](train.bat) dùng `D:\migra-ai\venv\Scripts\python.exe` và ghi vào `D:\migra-ai\runs\labmate-v1`. Gán `LABMATE_PYTHON` và `LABMATE_RUNS` nếu cần đổi đường dẫn. [requirements-train.txt](requirements-train.txt) ghi phiên bản môi trường đã thử nghiệm. [serve.py](serve.py) cung cấp hàm nạp Qwen offline, không mở máy chủ khi import.

Chạy trực tiếp `train.py` không qua tệp bat sẽ ghi vào `ai/runs/` khi chưa đặt `LABMATE_RUNS`. Mỗi lệnh tạo thư mục mới, ghi đường dẫn sau chữ `Run`. Nếu dùng `--out` hãy truyền đường dẫn tuyệt đối chưa tồn tại. Không dùng adapter trong `pilot/` để khởi tạo phiên train thật.

## Xem thủ công sau phiên train với `--no-eval`

Khi huấn luyện xong, mở PowerShell ở thư mục gốc và chạy `.\ai\preview.bat`. Công cụ nạp Qwen gốc và adapter trong `final/` của phiên hoàn tất gần nhất trên ổ D. Để chọn một phiên cụ thể, chạy `.\ai\preview.bat "$run"` với `$run` là thư mục chứa `final/`.

Nhập câu của bạn để xem dòng `Model >` và dòng `Bản nháp >` sau khi áp dụng. Dùng `/trung` để giả lập trùng lịch trước khi nhập yêu cầu đổi phòng, `/moi` để xóa ngữ cảnh hoặc `/thoat` để kết thúc. Công cụ không chấm điểm, đọc lịch, gửi đơn hay lưu hội thoại.

Với V2, [bộ lọc JSON](turn_format.py) mặc định giới hạn token sinh ra theo dạng JSON gọn đã dùng khi train. Nếu không có token hợp lệ trong 4.096 ứng viên đầu, thiếu token kết thúc hoặc đầu ra sai schema thì bản nháp được giữ nguyên. Bộ lọc không đảm bảo model hiểu đúng nội dung câu. Dùng `.\ai\preview.bat --raw` để xem kết quả không giới hạn cấu trúc. Trong cả hai chế độ, câu xác nhận ngắn như “Ừ” chỉ được phép tác động đến thiết bị đang hỏi. Khi đang hỏi thời lượng hoặc sĩ số, câu đó không tự điền số.

Ví dụ bạn có thể thử nhập lần lượt từng dòng sau.

```text
Mai 9h đến 11h, đặt P1 cho 35 bạn học lập trình, cần máy chiếu.
/trung
Giữ giờ là tốt nhất, nếu phải đổi thì kết thúc chậm nhất 12h.
/moi
Nhóm mình cần lắp cảm biến bằng Arduino, bạn tư vấn phòng nào?
```

Chế độ này giữ các mốc trung gian trong `step-050/`, `step-100/`… và ghi bước cuối vào `final/`. Chưa có lựa chọn `best/` vì chưa chấm điểm. Khi tiếp tục phiên bị gián đoạn, giữ cờ `--no-eval`. Việc đánh giá chỉ diễn ra khi chạy riêng `eval_booking.py` sau khi đã kiểm tra thủ công.

## Dữ liệu booking-v2 và cách huấn luyện tiếp

### V2 hoàn tất ngày 31/12/2026 · Chờ kiểm tra thủ công

Đã huấn luyện đủ 500 bước trên 2.000 mẫu qua 2 epoch. Phiên tiếp tục từ checkpoint 240 và tính lại các bước 241–243. Đã đối chiếu 144 tensor của adapter trong `final/` với checkpoint 500. `summary.json` ghi `evaluation=deferred`. Chưa có điểm dev hoặc test cho V2.

Trên laptop đã huấn luyện, mở PowerShell ở gốc dự án và chọn đúng thư mục phiên. Máy khác cần có trọng số gốc và adapter cục bộ.

```powershell
.\ai\preview.bat "D:\migra-ai\runs\labmate-v2\train-20261230-1643"
```

Dùng `/trung` để giả lập xung đột, `/moi` để đặt lại bản nháp và `/thoat` để kết thúc. Công cụ xem thử không truy vấn lịch thật hoặc gửi đơn.

### Thành phần dữ liệu

[V2](data/booking-v2/manifest.json) giữ 800 lượt train của V1 và bổ sung 1.200 lượt tiếng Việt tổng hợp từ [build_v2.py](build_v2.py). Tập dev và test tham chiếu đúng các tệp của V1 bằng SHA-256. Khi dựng tập train chỉ đối chiếu văn bản để phát hiện trùng câu. Giữ nguyên prompt, schema và cách chấm đầu ra thô. Vì các nhóm lỗi dev V1 đã được dùng để thiết kế dữ liệu, điểm dev lần sau phục vụ so sánh trong quá trình phát triển.

| Tác vụ | Thêm mới | Tổng train V2 |
|---|---:|---:|
| AI-01 · Ưu tiên, khóa và khoảng giờ khi trùng lịch | 360 | 560 |
| AI-02 · Nhu cầu thiết bị và phủ định | 240 | 440 |
| AI-03 · Hội thoại 4 lượt, sửa thông tin sau câu mở đầu | 480 | 800 |
| Mơ hồ và ngoài phạm vi | 120 | 200 |
| **Tổng** | **1.200** | **2.000** |

Phiên V2 dùng một adapter LoRA rank 8 khởi tạo từ trọng số cuối của V1. Optimizer và lịch học bắt đầu lại. Mỗi epoch có 250 bước, mỗi bước tích lũy 8 mẫu. Chạy từ thư mục gốc để tái tạo với một thư mục đầu ra mới.

```powershell
$v1 = 'D:\migra-ai\runs\labmate-v1\train-20261230-1532'
$run = 'D:\migra-ai\runs\labmate-v2\train-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
.\ai\train.bat train --dataset booking-v2 --init-run "$v1" --epochs 2 --no-eval --out "$run"
```

Nếu bị ngắt, trỏ `$run` đến đúng thư mục có `latest.pt`, giữ nguyên các tham số và thay `--out` bằng `--resume`. Khi đó trọng số, trạng thái AdamW và bộ sinh số ngẫu nhiên được khôi phục từ checkpoint V2. Tùy chọn `--init-run` dùng để xác minh nguồn V1 ban đầu. Để kiểm tra riêng dữ liệu V2 mà không train, chạy `& 'D:\migra-ai\venv\Scripts\python.exe' -B ai/build_v2.py --tokens`.

## Dữ liệu booking-v1

[Manifest](data/booking-v1/manifest.json) chứa số mẫu, nhóm, hàm băm từng tập và phiên bản hợp đồng đầu ra. Dữ liệu do [scenarios.py](scenarios.py) sinh từ khuôn tiếng Việt với seed 42. Mốc ngày giả định là 03/11/2026. Đây là dữ liệu tổng hợp, chưa phản ánh đầy đủ hội thoại thực tế.

| Nhóm | [Train](data/booking-v1/train.jsonl) | [Dev](data/booking-v1/dev.jsonl) | Test khóa |
|---|---:|---:|---:|
| AI-01 · Thay đổi khi trùng lịch | 200 | 25 | 25 |
| AI-02 · Tư vấn theo mục đích | 200 | 25 | 25 |
| AI-03 · Đặt và sửa qua hội thoại | 320 | 40 | 40 |
| guard · Mơ hồ và ngoài phạm vi | 80 | 10 | 10 |
| **Tổng** | **800** | **100** | **100** |

- 130 nhóm khuôn, mỗi nhóm chỉ thuộc một tập. AI-03 gồm 100 hội thoại, mỗi hội thoại có 4 lượt nối tiếp. Trong mã dòng, phần cuối là số lượt, phần trước là mã tình huống.
- Mỗi dòng có `id`, `group`, `task`, `input` và `target`. Chỉ [prompt](../docs/ai/system.vi.txt) và `input` được dùng làm ngữ cảnh. Chỉ phần trả lời `target` và EOS được tính loss. Dữ liệu kiểm tra `*.expected.jsonl` lưu riêng thay đổi bản nháp và hành động tham chiếu, chưa bao gồm lịch phòng.
- [build_data.py](build_data.py) kiểm tra mã thiết bị, schema, phủ định, thứ tự lượt và câu trùng sau khi chuẩn hóa. Script đối chiếu câu trùng với FR-07 và 14 mẫu minh họa. Không dùng các nhãn FR-07 làm dữ liệu train.
- Có thể dựng lại bằng `& 'D:\migra-ai\venv\Scripts\python.exe' ai/build_data.py --write --tokens`. Tệp hiện có phải khớp từng byte. Nếu đổi nội dung, dùng `--output` trỏ đến thư mục mới và cập nhật phiên bản trước khi chuyển tập chính.

## Tiếp tục, chọn và đánh giá adapter

Để tiếp tục từ checkpoint, gán `$run` bằng đường dẫn thư mục của phiên train và chạy lệnh dưới đây. Nếu dùng tùy chọn khác mặc định, truyền lại đúng `--epochs`, `--compact` và `--rank`.

```powershell
.\ai\train.bat train --resume "$run"
```

- [train.py](train.py) đóng băng model gốc, gắn LoRA lên `q_proj` và `v_proj`, tích lũy 8 lượt cho mỗi bước AdamW. Dùng `steps.jsonl` để theo dõi loss, thời gian và VRAM. Mỗi 10 bước ghi `latest.pt` chứa trọng số LoRA, optimizer, vị trí và trạng thái RNG. Nếu bị ngắt trước bước 10, khởi tạo phiên mới.
- Sau mỗi 50 bước, [eval_booking.py](eval_booking.py) chấm 100 câu dev bằng greedy. Lỗi schema hoặc quá 20 giây tính sai. So sánh `dev-base.json` và `dev-<bước>.json`. Chỉ lưu `best/` khi có ít nhất 99/100 JSON hợp lệ. Ưu tiên trung bình điểm 4 nhóm, ít lỗi phủ định và p95 thấp. Trước khi đủ chuẩn, theo dõi tiến bộ về số JSON hợp lệ rồi đến điểm trung bình. Dừng sau 2 lượt không cải thiện.
- Để kiểm tra lại bản tốt nhất, dùng `& 'D:\migra-ai\venv\Scripts\python.exe' ai/eval_booking.py "$run"`. Chỉ thêm `--final-test` khi đã chốt bản cuối và kiểm tra xong nghiệp vụ. Script từ chối ghi đè `test.json` đã có của phiên. Không dùng điểm test để chọn checkpoint.
- Điểm JSON ở đây chỉ đánh giá từng lượt có ngữ cảnh chuẩn. Kiểm thử hội thoại tự nối lượt, xếp hạng lịch, bất biến nghiệp vụ và tích hợp giao diện vẫn là bước riêng trước khi đưa vào sử dụng.

## Kết quả thử trên RTX 4050 Laptop 6 GB

Ngày 30/12/2026, cấu hình mặc định đã chạy được 10 bước trên 80 dòng train. Tổng thời gian cho các bước cập nhật là 53,3 giây. Đỉnh bộ nhớ PyTorch cấp phát 3.822 MiB, giữ trước 4.046 MiB. Đã xác nhận trọng số gốc giữ nguyên, trọng số LoRA thay đổi và 144 tensor khớp sau khi nạp lại.

Phiên thử cục bộ nằm tại `ai/runs/smoke-20261230-150457/`. Lệnh dưới đây nạp adapter thử từ đĩa và chấm lại hai câu trong mỗi nhóm bằng dữ liệu train đã dùng.

```powershell
& 'D:\migra-ai\venv\Scripts\python.exe' ai/eval_booking.py ai/runs/smoke-20261230-150457 --pilot
```

Kết quả thử là **2/8 câu đúng cấu trúc, 0/8 khớp đầy đủ nhãn**. Ví dụ model còn đưa `priority` ra ngoài `set`, bỏ sót phủ định và nhầm ý định. Các số này chỉ áp dụng cho phiên thử 10 bước.

## Phiên V1 ngày 30/12/2026

Đã chạy `train --no-eval` đủ 300 bước trên 800 mẫu trong 3 epoch, mất 20 phút 24 giây từ lúc ghi cấu hình đến lúc lưu báo cáo. Thư mục `D:\migra-ai\runs\labmate-v1\train-20261230-1532` có 5 mốc trung gian, adapter cuối trong `final/` và nhật ký `steps.jsonl`. Sau khi train, [báo cáo dev](reports/train-20261230-1532/README.md) ghi nhận 48/100 lượt đúng theo tác vụ cho adapter và 5/100 cho Qwen gốc. Chưa chấm test khóa. Người dùng có thể tự nhập câu bằng `.\ai\preview.bat`.
