# 02 – Nghiệp vụ (FR Must: FR-01..04, kèm FR-05 vì liên quan trạng thái)

> [Đặc tả 26 use case](design/USE_CASES.md) kế thừa UC1–UC8 và bổ sung đối chiếu với hai ảnh cũ. Xem [sơ đồ theo vai trò](design/diagrams/02-use-cases.svg).

## 1. AI được làm?
| Tác nhân | Use case |
|---|---|
| Sinh viên (SV), Giảng viên (GV) = **Người đặt** | UC1 Đăng nhập · UC2 Xem phòng & lịch theo ngày · UC3 Gửi yêu cầu đặt phòng · UC4 Xem yêu cầu của tôi · UC5 Hủy yêu cầu |
| Quản lý lab (QL) | UC1 · UC2 · UC6 Xem danh sách chờ duyệt · UC7 Duyệt yêu cầu · UC8 Từ chối yêu cầu (kèm lý do) |

```mermaid
flowchart LR
  SV[Sinh viên]
  GV[Giảng viên]
  QL[Quản lý lab]
  UC1([UC1 Đăng nhập])
  UC2([UC2 Xem phòng & lịch theo ngày])
  UC3([UC3 Gửi yêu cầu đặt phòng])
  UC4([UC4 Xem yêu cầu của tôi])
  UC5([UC5 Hủy yêu cầu])
  UC6([UC6 Xem danh sách chờ duyệt])
  UC7([UC7 Duyệt yêu cầu])
  UC8([UC8 Từ chối kèm lý do])
  SV --> UC1 & UC2 & UC3 & UC4 & UC5
  GV --> UC1 & UC2 & UC3 & UC4 & UC5
  QL --> UC1 & UC2 & UC6 & UC7 & UC8
```

## 2. Làm các BƯỚC nào?

**UC1 – Đăng nhập (FR-01)**
```mermaid
flowchart TD
  A([Nhập tài khoản, mật khẩu]) --> B{Đúng?}
  B -- Không / BR-10 --> E[Báo: Sai tài khoản hoặc mật khẩu] --> A
  B -- Có --> C[Lưu phiên + vai trò]
  C --> D([Vào màn hình theo vai trò: Người đặt → Lịch phòng; QL → Chờ duyệt])
```

**UC2 – Xem phòng & lịch (FR-02):** chọn ngày (mặc định hôm nay) → hệ thống hiện 5 phòng (sức chứa, thiết bị) + các khung **đã duyệt** và **đang chờ** của mỗi phòng trong ngày, hiển thị khác màu. Không có nhánh lỗi nghiệp vụ.

**UC3 – Gửi yêu cầu đặt phòng (FR-03)**
```mermaid
flowchart TD
  A([Chọn phòng, ngày, giờ BĐ-KT, sĩ số, mục đích]) --> B{Giờ hợp lệ?}
  B -- Không / BR-01, BR-02 --> X1[Báo lỗi giờ]
  B -- Có --> C{Sĩ số ≤ sức chứa?}
  C -- Không / BR-03 --> X2[Báo vượt sức chứa]
  C -- Có --> D{Trùng lịch ĐÃ DUYỆT?}
  D -- Có / BR-04 --> X3[Từ chối: Trùng lịch đã duyệt + khung bị trùng]
  D -- Không --> F[Lưu yêu cầu = CHỜ DUYỆT, BR-05]
  F --> G([Hiện trong Yêu cầu của tôi])
```

**UC6-8 – Duyệt / Từ chối (FR-04)**
```mermaid
flowchart TD
  A([QL mở danh sách chờ, mới nhất lên đầu - BR-08]) --> B[Chọn 1 yêu cầu]
  B --> C{Duyệt hay Từ chối?}
  C -- Từ chối --> R{Có lý do 5-200 ký tự?}
  R -- Không / BR-07 --> X1[Báo bắt buộc nhập lý do]
  R -- Có --> R2[Trạng thái = TỪ CHỐI + lý do]
  C -- Duyệt --> D{Còn CHỜ DUYỆT và không trùng lịch đã duyệt?}
  D -- Không / BR-06 --> X2[Báo không thể duyệt, tải lại]
  D -- Có --> E[Trạng thái = ĐÃ DUYỆT; tự từ chối các yêu cầu chờ trùng giờ - BR-09]
  E --> F([Người đặt thấy trạng thái mới + lý do])
```

**UC5 – Hủy yêu cầu (FR-05)**
```mermaid
flowchart TD
  A([Người đặt bấm Hủy]) --> B{Là chủ yêu cầu?}
  B -- Không / BR-11 --> X1[Báo không có quyền]
  B -- Có --> C{Trạng thái CHỜ hoặc ĐÃ DUYỆT và chưa tới giờ BĐ?}
  C -- Không / BR-12 --> X2[Báo không thể hủy]
  C -- Có --> D([Trạng thái = ĐÃ HỦY, khung giờ được giải phóng])
```

## 3. Trạng thái – Yêu cầu đặt phòng (Booking)
```mermaid
stateDiagram-v2
  [*] --> PENDING: Gửi hợp lệ (qua BR-01..04)
  PENDING --> APPROVED: QL duyệt (BR-06)
  PENDING --> REJECTED: QL từ chối kèm lý do (BR-07)
  PENDING --> REJECTED: Tự động khi yêu cầu trùng giờ được duyệt (BR-09)
  PENDING --> CANCELLED: Người đặt hủy (BR-12)
  APPROVED --> CANCELLED: Người đặt hủy trước giờ BĐ (BR-12)
  REJECTED --> [*]
  CANCELLED --> [*]
  APPROVED --> [*]
```
Yêu cầu bị chặn ngay lúc gửi (BR-01..04) **không được lưu**, chỉ trả lỗi. REJECTED/CANCELLED là trạng thái cuối, không mở lại.

## 4. KHI NÀO được / KHÔNG?
| Mã | Quy tắc | Con số / ngoại lệ |
|---|---|---|
| BR-01 | Khung giờ hợp lệ: BĐ < KT, trong giờ mở cửa, bước 30 phút, trong 1 ngày | 07:00-21:00; thời lượng 30 phút - 3 giờ |
| BR-02 | Không đặt vào quá khứ, không đặt quá xa | Giờ BĐ > hiện tại; ngày ≤ hôm nay + 30 ngày |
| BR-03 | Sĩ số trong giới hạn phòng | 1 ≤ sĩ số ≤ sức chứa |
| BR-04 | **Chặn khi gửi** nếu trùng một yêu cầu APPROVED cùng phòng | Trùng khi `BĐ_mới < KT_cũ` và `KT_mới > BĐ_cũ`. Chạm biên (10:00 nối 10:00) **không** tính là trùng |
| BR-05 | Trùng với yêu cầu **PENDING** thì vẫn cho gửi, các yêu cầu cùng chờ | Cảnh báo "Đang có N yêu cầu chờ cùng khung giờ" |
| BR-06 | Chỉ QL được duyệt; chỉ duyệt được yêu cầu PENDING; kiểm tra lại BR-04 lúc duyệt, kiểm tra và ghi trong **1 transaction** | Chống 2 QL duyệt 2 yêu cầu trùng cùng lúc |
| BR-07 | Từ chối **bắt buộc có lý do** | 5-200 ký tự |
| BR-08 | Danh sách chờ: mới gửi lên đầu; GV có nhãn nổi bật; tự làm mới + thông báo cho QL khi có yêu cầu mới | Làm mới mỗi 5 giây |
| BR-13 | Một người không được giữ 2 yêu cầu PENDING/APPROVED giao giờ trong cùng ngày, kể cả khác phòng | Áp dụng SV và GV |
| BR-14 | Mỗi người tối đa 5 yêu cầu PENDING/APPROVED mỗi ngày (cùng hay khác phòng) | 5/ngày; hủy hoặc bị từ chối thì không tính |
| BR-09 | Duyệt X thì mọi PENDING cùng phòng, trùng giờ với X → REJECTED tự động | Lý do: "Ưu tiên lịch giảng dạy" nếu X của GV và yêu cầu bị ảnh hưởng của SV; còn lại "Trùng lịch đã duyệt" |
| BR-10 | Đăng nhập sai thì báo chung, không nói sai trường nào | Tài khoản tạo sẵn, không có đăng ký |
| BR-11 | Người đặt chỉ xem/hủy yêu cầu **của mình**; QL không gửi yêu cầu; lịch phòng ai đăng nhập cũng xem được | – |
| BR-12 | Hủy khi trạng thái PENDING/APPROVED và **trước giờ BĐ** | Sau giờ BĐ thì không được hủy |

## Truy vết BR → FR
| BR | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **FR** | 03 | 03 | 03 | 03 | 03 | 04 | 04 | 04, 09 | 04, 09 | 01 | 01, 05 | 05 |
