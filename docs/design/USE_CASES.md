# Đặc tả 26 use case của LabMate

[Hồ sơ thiết kế](README.md) · [Sơ đồ nghiệp vụ](diagrams/02-use-cases.svg) · [Sơ đồ mở rộng](diagrams/03-extensions.svg) · [Quy tắc dữ liệu](DATABASE.md)

## Phạm vi và quyền

Mã UC01–UC08 kế thừa thứ tự trong [nghiệp vụ gốc](../02_NGHIEP_VU.md). Dùng mã UC để liên kết giao diện, dịch vụ và kiểm thử. Các mã FR thuộc [đặc tả ứng dụng](../SYSTEM_SPECIFICATION.md). PB thuộc [Product Backlog](../agile/BACKLOG.md). Số thứ tự UC không thể hiện độ ưu tiên.

| Tác nhân | Có thể dùng hiện tại | Phạm vi mở rộng | Giới hạn cần kiểm tra |
|---|---|---|---|
| Sinh viên · STUDENT | UC01–05, 09, 10, 12 | UC15–17, 20, 24 | Xem và hủy đơn của mình. Lịch chung ẩn thông tin cá nhân |
| Giảng viên · LECTURER | Giống sinh viên | Giống sinh viên | Nhãn giảng dạy chỉ ảnh hưởng lý do từ chối ở UC07 |
| Quản lý lab · MANAGER | UC01, 02, 06–08, 11, 12 | UC13, 18, 19, 24 | Không dùng quyền quản lý để đặt hộ hay truy cập nhật ký quản trị |
| Quản trị viên · ADMIN | Chưa cấp trong V1 | UC01, 12, 21–24 | Không mặc nhiên có quyền xem lịch, đặt phòng hoặc duyệt |
| Người vận hành | UC14 qua CLI | UC25, 26 | Công cụ nội bộ, tách khỏi vai trò đăng nhập web |
| Dịch vụ AI nội bộ | Hỗ trợ UC10 khi được bật | Hỗ trợ UC15–17, 23 | Chỉ cung cấp kết quả phân tích. Không được tạo hay duyệt đơn |

**Quy ước chung.** Mọi thao tác web sau đăng nhập cần phiên hợp lệ, trừ yêu cầu khôi phục tài khoản. Khi buộc đổi mật khẩu chỉ cho phép xem phiên, đổi mật khẩu và đăng xuất. API xác định người thao tác từ phiên. Lỗi đầu vào trả 400, cần đăng nhập trả 401, thiếu quyền trả 403, đối tượng không tồn tại trả 404, xung đột nghiệp vụ thường trả 409. Lỗi ghi phải hoàn tác toàn bộ thay đổi liên quan. Chỉ các UC được đánh dấu **đã có** mới mô tả hành vi hiện tại. Các API còn lại là hợp đồng dự kiến.

## A · Truy cập và lịch phòng

### UC01 · Đăng nhập và đăng xuất — đã có

**Tác nhân và điều kiện** · Người có tài khoản. FR-01, FR-11 · M01, M04.

1. Nhập username hoặc email và mật khẩu. Gửi `POST /api/auth/login`.
2. Dịch vụ xác thực, tạo phiên, trả thông tin người dùng và chuyển đến UC12 nếu bắt buộc.
3. Khi mở lại trang, kiểm tra `GET /api/auth/me`. Khi đăng xuất, gọi `POST /api/auth/logout` và bỏ mã phiên phía trình duyệt.

**Ngoại lệ và kết quả** · Thông tin sai không tạo phiên. Phiên hết hạn sau 30 phút không hoạt động hoặc tối đa 12 giờ. Kiểm tra lại bằng mã đã đăng xuất phải thất bại. Cơ chế cookie và CSRF thuộc PB-05.

### UC02 · Xem lịch phòng — đã có

**Tác nhân và điều kiện** · Ba vai trò hiện tại, đã qua UC01. FR-02 · M05, M08.

1. Chọn ngày, mặc định hôm nay. Gọi `GET /api/rooms?date=YYYY-MM-DD`.
2. Hiển thị sức chứa, thiết bị và các khoảng PENDING, APPROVED theo giờ tăng dần.
3. Người đặt chỉ nhận giờ bắt đầu, kết thúc và trạng thái trên mỗi lượt. Quản lý được thấy thêm mã đơn, họ tên, vai trò và mục đích.

**Ngoại lệ và kết quả** · Báo lỗi ngày sai. Phòng chưa có đơn vẫn xuất hiện với lịch rỗng. Không dùng trường ẩn ở trình duyệt để bảo vệ danh tính. V2 thêm khoảng bảo trì với thông tin tối thiểu.

### UC12 · Đổi mật khẩu — đã có

**Tác nhân và điều kiện** · Chủ phiên, gồm tài khoản vừa được cấp. FR-11 · M01, M02.

1. Nhập mật khẩu hiện tại và mật khẩu mới, gọi `POST /api/auth/change-password`.
2. Xác thực lại, cập nhật giá trị băm và bỏ cờ bắt buộc. Thu hồi mọi phiên cũ và cấp phiên mới cho lần đổi thành công.

**Ngoại lệ và kết quả** · Nếu xác thực hoặc kiểm tra mật khẩu mới thất bại, giữ nguyên thông tin đăng nhập. Sau khi đổi, thử lại trên trình duyệt thứ hai bằng phiên cũ phải bị từ chối.

### UC24 · Khôi phục mật khẩu — đề xuất

**Tác nhân và điều kiện** · Người quên mật khẩu có kênh xác minh đã đăng ký. M01, M02, M04 · PB-18.

1. Nhập định danh. Hệ thống phản hồi chung, giới hạn số lần yêu cầu và gửi mã qua kênh đã xác minh nếu đủ điều kiện.
2. Kiểm tra mã dùng một lần và hạn dùng trong giao dịch, cập nhật mật khẩu, hủy mã và các phiên cũ. Yêu cầu đăng nhập lại.

**Ngoại lệ và kết quả** · Mã sai, hết hạn, đã sử dụng hoặc tài khoản bị khóa đều không làm thay đổi mật khẩu. Cần chốt kênh xác minh, thời hạn và chính sách thử lại trước khi bật chức năng.

## B · Người đặt phòng

### UC03 · Gửi đơn đặt phòng — đã có

**Tác nhân và điều kiện** · Sinh viên hoặc giảng viên chọn từ UC02, UC09, UC10 hoặc bản nháp AI tương lai. FR-03 · M06, M08 · [Hoạt động](diagrams/09-activity.svg).

1. Xác nhận phòng, ngày, giờ bắt đầu và kết thúc, số người và mục đích. Chỉ nút gửi mới gọi `POST /api/bookings`.
2. Kiểm tra phòng, giờ, sức chứa. Trong giao dịch kiểm tra lịch đã duyệt, lịch cá nhân và số lượt trong ngày theo [bảng quy tắc](DATABASE.md).
3. Tạo một đơn PENDING. Trả 201, mã đơn và số đơn chờ khác trùng giờ. Làm mới lịch và danh sách cá nhân.

**Ngoại lệ và kết quả** · Trùng APPROVED trả `BOOKING_CONFLICT`. Trùng lịch cá nhân trả `OVERLAPS_OWN_BOOKING`. Lượt thứ sáu còn hiệu lực trả `DAILY_LIMIT_EXCEEDED`. Giữ dữ liệu đã nhập khi có lỗi. Hai người cùng gửi khung trống có thể cùng chờ.

### UC04 · Xem đơn của tôi — đã có

**Tác nhân và điều kiện** · Người đặt đã đăng nhập. FR-04 · M06.

1. Mở danh sách, gọi `GET /api/bookings/mine`. Lọc theo định danh từ phiên và xếp mới nhất trước.
2. Xem phòng, thời gian, trạng thái, lý do từ chối nếu có và khả năng hủy.

**Ngoại lệ và kết quả** · Tài khoản mới thấy trạng thái rỗng. Thay tham số người dùng phía trình duyệt không làm lộ đơn người khác. Khi dữ liệu thay đổi, lần tải lại phản ánh trạng thái mới.

### UC05 · Hủy đơn của tôi — đã có

**Tác nhân và điều kiện** · Chủ đơn PENDING hoặc APPROVED, chưa đến giờ bắt đầu. FR-05 · M06.

1. Chọn đơn, xác nhận hủy và gửi `POST /api/bookings/:id/cancel`.
2. Kiểm tra lại quyền sở hữu, trạng thái, thời gian. Chuyển sang CANCELLED, giữ dấu vết duyệt nếu có. V2 ghi thêm thời điểm hủy.

**Ngoại lệ và kết quả** · Sai chủ đơn trả 403. Đến đúng giờ bắt đầu hoặc đã kết thúc xử lý trả 409. Sau thành công, đơn thôi chiếm lịch và hạn mức. Các đơn bị từ chối trước đó giữ nguyên.

### UC09 · Gợi ý phòng theo bộ lọc — đã có

**Tác nhân và điều kiện** · Người đặt biết khung giờ và số người. FR-06 · M05, M06, M08.

1. Gọi `GET /api/suggestions` với ngày, giờ, số người và thiết bị yêu cầu.
2. Lọc phòng đủ chỗ, có đủ mọi thiết bị và không giao lịch APPROVED. Xếp sức chứa nhỏ nhất trước, sau đó ít đơn chờ trùng hơn.
3. Hiển thị số đơn chờ trùng. Người dùng chọn phòng để điền UC03.

**Ngoại lệ và kết quả** · Không có phòng trả danh sách rỗng và gợi ý đổi giờ. Gợi ý không giữ chỗ. Khi gửi, UC03 kiểm tra lại cả lịch cá nhân.

### UC10 · Điền biểu mẫu từ một câu — đã có

**Tác nhân và điều kiện** · Người đặt nhập yêu cầu dài 3–200 ký tự. FR-07 · M11.

1. Gọi `POST /api/nlp/parse`. Dịch vụ phân tích câu bằng quy tắc hoặc model tùy cấu hình.
2. Điền các trường nhận diện được. Người đặt kiểm tra, bổ sung và tự thực hiện UC03.

**Ngoại lệ và kết quả** · Dịch vụ model lỗi thì dùng quy tắc. Câu thiếu trường không tạo đơn. Có thể tiếp tục bằng tay. Hội thoại nhiều lượt thuộc UC15.

## C · Quản lý lab

### UC06 · Xem hàng chờ — đã có

**Tác nhân và điều kiện** · Quản lý đã đăng nhập. FR-04 · M07, M09.

1. Gọi `GET /api/bookings/pending`, lấy đơn PENDING từ hôm nay, giảm dần theo thời điểm gửi rồi mã đơn.
2. Đọc thông tin liên quan và những đơn giao giờ. Chọn UC07 hoặc UC08.

**Ngoại lệ và kết quả** · Hàng chờ có thể rỗng. Đơn hôm nay đã qua giờ không còn duyệt được. Việc xem danh sách không thay đổi đơn, không tự đẩy giảng viên lên đầu.

### UC07 · Duyệt và xử lý đơn trùng — đã có

**Tác nhân và điều kiện** · Quản lý chọn một đơn PENDING chưa bắt đầu. FR-04, FR-09 · M07 · [Trình tự đích](diagrams/11-sequence-approval.svg).

1. Gọi `POST /api/bookings/:id/approve`. Trong giao dịch, đọc lại trạng thái, thời điểm và mọi lịch APPROVED giao giờ cùng phòng, cùng ngày.
2. Duyệt đơn được chọn. Từ chối mọi đơn PENDING khác giao giờ cùng phòng, cùng ngày. Dùng cùng người và thời điểm ra quyết định.
3. Nếu duyệt giảng viên và đơn bị loại của sinh viên, ghi “Ưu tiên lịch giảng dạy”. Trường hợp khác ghi “Trùng lịch đã duyệt”.
4. Trả kết quả sau khi hoàn tất. V2 ghi sự kiện, thông báo cho từng chủ đơn và nhật ký cùng giao dịch.

**Ngoại lệ và kết quả** · Đơn đã xử lý, đã bắt đầu hoặc trùng lịch duyệt trả 409. Hai quản lý duyệt chéo chỉ được có tối đa một đơn APPROVED trong khoảng giao nhau. Khi ghi lỗi, khôi phục cả nhóm đơn.

### UC08 · Từ chối thủ công — đã có

**Tác nhân và điều kiện** · Quản lý chọn đơn PENDING. FR-04 · M07.

1. Nhập lý do 5–200 ký tự sau khi bỏ khoảng trắng đầu cuối. Gửi `POST /api/bookings/:id/reject`.
2. Lưu REJECTED, lý do, người và thời điểm quyết định. Người đặt xem kết quả tại UC04.

**Ngoại lệ và kết quả** · Lý do không hợp lệ trả 400. Đơn đã chuyển trạng thái trả 409. Có thể từ chối đơn chờ đã quá giờ. Không tác động các đơn khác.

### UC11 · Tra lịch sử quyết định — đã có

**Tác nhân và điều kiện** · Quản lý lab. FR-10 · M07, M14.

1. Gọi `GET /api/bookings/history`, có thể lọc APPROVED, REJECTED hoặc CANCELLED.
2. Xem tối đa 300 đơn cùng thông tin xử lý còn được lưu.

**Ngoại lệ và kết quả** · Bộ lọc PENDING không hợp lệ. Xem lịch sử không thay đổi dữ liệu. V1 chưa tái hiện đầy đủ từng lần chuyển trạng thái của một đơn.

### UC13 · Thống kê giờ đã duyệt — có khung, API trả 501

**Tác nhân và điều kiện** · Quản lý cần so sánh phòng. FR-08 · M10 · PB-14.

1. Gọi `GET /api/stats/utilization` với cả from và to hoặc bỏ cả hai để lấy 30 ngày kết thúc hôm nay. Tối đa 90 ngày, tính hai đầu.
2. Cộng số phút APPROVED mỗi phòng. Chia cho 60 để ra giờ. Chia số phút cho `840 × số ngày` để ra tỷ lệ sử dụng theo lịch.

**Ngoại lệ và kết quả đích** · Ngày đảo thứ tự, thiếu một đầu hoặc quá giới hạn phải báo lỗi. Trả cả phòng có 0 giờ. Một phòng duyệt 210 phút trong một ngày hiển thị 3,5 giờ và 25%. Chỉ số chưa đo thời gian thực tế có người trong phòng.

### UC18 · Quản lý phòng và thiết bị — đề xuất

**Tác nhân và điều kiện** · Quản lý lab. M05, M08 · PB-12.

1. Tạo hoặc sửa phòng bằng `POST /api/rooms` hoặc `PATCH /api/rooms/:id`. Nhập mã, tên, sức chứa, trạng thái và thiết bị từ danh mục.
2. Loại thiết bị lặp. Kiểm tra mã duy nhất và đơn còn hiệu lực. Ghi phòng, liên kết thiết bị và audit cùng giao dịch.

**Ngoại lệ và kết quả** · Báo danh sách cần xử lý nếu giảm sức chứa hoặc ngừng phòng ảnh hưởng lịch đang dùng hay sắp tới. Có thể ngừng nhận đơn mà vẫn tra lịch sử được.

### UC19 · Khóa lịch bảo trì — đề xuất

**Tác nhân và điều kiện** · Quản lý chọn phòng, ngày và khoảng giờ. M05–08 · PB-12.

1. Nhập lý do và gửi `POST /api/rooms/:id/maintenance`. Kiểm tra lịch giao nhau, tạo khoảng khóa và ghi người thao tác.
2. Cập nhật lịch, gợi ý và điều kiện gửi đơn. Khi mở lại, kiểm tra block thuộc phòng rồi gọi `DELETE /api/rooms/:id/maintenance/:blockId` và ghi audit.

**Ngoại lệ và kết quả** · Xung đột với bảo trì, PENDING hoặc APPROVED phải dừng, không tự hủy đơn. Hai khoảng chỉ chạm biên được phép. Đổi khoảng bằng thay thế trong cùng giao dịch.

## D · Hội thoại và thông báo

[Trình tự AI](diagrams/12-sequence-ai.svg) · [Hợp đồng JSON](../ai/turn.schema.json) · [M11](../agile/modules/M11.md)

### UC15 · Đặt phòng bằng hội thoại — đề xuất

**Tác nhân và điều kiện** · Người đặt mở phiên trợ lý riêng. AI-03 · M11, M12 · PB-17.

1. Gửi `POST /api/assistant/turn` với text 1–200 ký tự, conversationId và version khi có. Kiểm tra chủ phiên và phiên bản nháp.
2. Kiểm tra JSON của model. Chỉ sửa trường người dùng nêu, giữ phần đã xác nhận. Hỏi lại trường còn thiếu hoặc chuyển UC16, UC17 khi phù hợp.
3. Hiển thị bản nháp. Chỉ nút gửi riêng chuyển dữ liệu sang UC03.

**Ngoại lệ và kết quả** · Phiên khác không đọc được nháp. Nếu phiên bản cũ, yêu cầu đồng bộ. Khi lỗi model hoặc JSON sai, giữ bản nháp và mở cách nhập dự phòng. Câu “đồng ý” khi đang hỏi thiết bị chỉ xác nhận thiết bị. Gặp 409 lúc gửi thì tải lại lịch.

### UC16 · Tìm lịch thay thế — đề xuất

**Tác nhân và điều kiện** · Người đặt gặp xung đột hoặc yêu cầu phương án khác. AI-01 · M06, M08, M11 · PB-17.

1. Xác định thời lượng, số người, thiết bị bắt buộc, phòng hoặc giờ đã khóa và khoảng tìm kiếm.
2. API tra lịch thật, lọc khả dụng, lịch cá nhân và hạn mức. Xếp theo ưu tiên giữ giờ, giữ phòng hoặc gần nhất. Trả tối đa ba phương án có giải thích.
3. Người dùng chọn phương án để cập nhật nháp. Kiểm tra lại qua UC03 khi gửi.

**Ngoại lệ và kết quả** · Nếu khóa cả giờ lẫn phòng đã bận, trả danh sách rỗng và hỏi có thể thay đổi điều kiện nào. Không tự ý nới khóa, đổi thời lượng hay hủy đơn cũ.

### UC17 · Tư vấn theo mục đích — đề xuất

**Tác nhân và điều kiện** · Người đặt mô tả buổi học hoặc họp. AI-02 · M05, M11 · PB-17.

1. Phân biệt thiết bị bắt buộc, thiết bị suy ra và thiết bị bị loại. Ví dụ “trình bày đồ án” có thể gợi ý máy chiếu.
2. Hỏi xác nhận trước khi biến gợi ý thành điều kiện bắt buộc. Tra danh mục thật, kiểm tra sức chứa và tra lịch khi đã biết giờ.
3. Giải thích lý do, đưa lựa chọn vào UC15 hoặc UC03.

**Ngoại lệ và kết quả** · Không khẳng định phòng trống khi chưa có khung giờ. Nếu không có phòng phù hợp, hỏi điều kiện có thể thay đổi. Thiết bị đã bỏ không tự xuất hiện lại như yêu cầu bắt buộc.

### UC20 · Đọc thông báo quyết định — đề xuất

**Tác nhân và điều kiện** · Người đặt là người nhận của một sự kiện duyệt hoặc từ chối. M09 · PB-13.

1. UC07 hoặc UC08 tạo một thông báo cho mỗi cặp sự kiện và chủ đơn trong giao dịch.
2. Tải `GET /api/notifications?cursor=` theo thứ tự mới nhất, mở đơn cá nhân và gọi `POST /api/notifications/:id/read`.

**Ngoại lệ và kết quả** · Đọc lại không tạo thêm thông báo. Không thể đánh dấu thay người khác. Nếu quyết định bị hoàn tác, hộp thư giữ nguyên. Việc kiểm tra đơn mới định kỳ của quản lý ở V1 là luồng riêng.

## E · Quản trị và vận hành

### UC14 · Khởi tạo quản lý đầu tiên — đã có

**Tác nhân và điều kiện** · Người vận hành được phép truy cập CLI của môi trường mới, chưa có MANAGER. M01, M02, M13 · PB-03.

1. Chạy công cụ `bootstrap:manager` theo [quy trình Sprint 1](../agile/SPRINT-01-REVIEW.md). Nhập định danh, email và mật khẩu qua lời nhắc được che.
2. Xác thực môi trường, kiểm tra định danh và tạo đúng một MANAGER bắt buộc đổi mật khẩu.

**Ngoại lệ và kết quả** · Nếu đã có quản lý hoặc trùng định danh, dừng và giữ nguyên dữ liệu. Công cụ không cấp ADMIN. Cần thiết kế quy trình cấp ADMIN đầu tiên riêng trong PB-10.

### UC21 · Quản lý tài khoản và quyền — đề xuất

**Tác nhân và điều kiện** · ADMIN được cấp quyền quản trị. M02, M03, M14 · PB-10, PB-11.

1. Tìm, tạo, cập nhật, khóa, mở khóa hoặc đổi vai trò tài khoản. Hiển thị quyền tương ứng trước khi xác nhận.
2. Kiểm tra xung đột định danh và bảo toàn quản trị viên hoạt động cuối cùng. Với thay đổi vai trò người đang có đơn hiệu lực, đề xuất yêu cầu xử lý đơn trước.
3. Ghi thay đổi và nhật ký. Thu hồi phiên khi quyền truy cập thay đổi.

**Ngoại lệ và kết quả** · Không cho phép tự nâng quyền qua payload, làm mất ADMIN cuối cùng hoặc xóa lịch sử đơn. Đổi chính sách quyền toàn hệ thống cần quy trình phát hành riêng.

### UC22 · Tra nhật ký — đề xuất

**Tác nhân và điều kiện** · ADMIN có quyền audit.read. M14 · PB-11.

1. Chọn khoảng thời gian hoặc hành động. Gọi `GET /api/audit-logs` có phân trang, mặc định 50, tối đa 100 mục mỗi trang.
2. Dùng request_id liên kết quyết định chính và từng đơn bị ảnh hưởng. Hiển thị người, đối tượng, thay đổi và thời gian theo giờ Việt Nam.

**Ngoại lệ và kết quả** · Sai quyền bị chặn. Không cho sửa hoặc xóa bản ghi nghiệp vụ. Không trả mật khẩu, token, nội dung hội thoại hoặc toàn bộ request.

### UC23 · Quản lý phiên bản AI — đề xuất

**Tác nhân và điều kiện** · ADMIN được phân công quản lý model, có bản ứng viên và bằng chứng phê duyệt. M12 · PB-15–17.

1. Đối chiếu phiên bản nền, mã băm adapter, manifest và kết quả đánh giá được phép. Đăng ký CANDIDATE.
2. Kiểm tra dịch vụ nội bộ nạp đúng phiên bản. Chuyển bản trước thành RETIRED và bản được chọn thành ACTIVE trong cùng giao dịch. Ghi nhật ký.
3. Theo dõi lỗi, độ trễ và số lượt dùng phương án dự phòng. Có thể tắt hoặc khôi phục phiên bản trước đã xác minh.

**Ngoại lệ và kết quả** · Thiếu phê duyệt hoặc sai phiên bản thì giữ bản cũ. Chỉ một bản ACTIVE hoặc tắt hoàn toàn. Huấn luyện, đánh giá và phát hành là ba quyết định riêng.

### UC25 · Khôi phục dữ liệu — đề xuất

**Tác nhân và điều kiện** · Người vận hành có bản sao nhất quán và môi trường cô lập. M13, M16 · PB-07.

1. Xác minh nguồn, thời điểm sao lưu và phiên bản schema. Khôi phục sang đích trống.
2. Kiểm tra khóa ngoại, tính toàn vẹn, số lượng và lịch giao nhau. Thử đăng nhập, gửi, duyệt và hủy trên bản thử.
3. Ghi thời gian khôi phục, lượng dữ liệu có thể mất và quyết định có chuyển sang đích mới hay không.

**Ngoại lệ và kết quả** · Sai nhãn môi trường, sai số hoặc lỗi kiểm tra thì dừng chuyển đổi. Giữ bản gốc và báo cáo diễn tập.

### UC26 · Giám sát và triển khai — đề xuất

**Tác nhân và điều kiện** · Người vận hành được cấp quyền, có cấu hình theo môi trường và bản phát hành trước. M04, M15, M16 · PB-06, PB-09.

1. Kiểm tra cấu hình, đường dẫn dữ liệu, HTTPS và kết quả kiểm thử trên staging. Xác minh `GET /api/health` và chạy thử một luồng nghiệp vụ.
2. Triển khai bản đã duyệt, kiểm tra lại API, thống kê lỗi và độ trễ theo request_id.
3. Nếu kiểm tra thất bại, ngừng phát hành, quay lại bản tương thích dữ liệu và ghi lại nguyên nhân.

**Ngoại lệ và kết quả** · Có endpoint health ở V1. Việc giám sát liên tục, cảnh báo và diễn tập quay lui vẫn cần triển khai. AI gặp lỗi riêng có thể tắt độc lập.

## Đối chiếu tài liệu cũ

Hai [ảnh use case ban đầu](../Usecase/) dùng hệ mã khác. Bảng này giúp đọc lại slide đã có. Mã đầu tiên trong mỗi hàng thuộc ảnh cũ.

| Mã cũ | Mã dùng trong hồ sơ | Ý nghĩa |
|---|---|---|
| 01, 02 | UC01, UC02 | Đăng nhập, xem lịch |
| 03, 04 | UC02 hoặc UC09, UC03 | Tìm phòng, gửi yêu cầu |
| 05, 06 | UC09 hoặc UC17, UC10 hoặc UC15 | Phân biệt bộ lọc với tư vấn, câu đơn với hội thoại |
| 07, 08 | UC04, UC05 | Đơn cá nhân, hủy |
| 09 | UC07 · BR-09 | Hệ quả khi duyệt, không phải bước tự ưu tiên hàng chờ |
| 10, 11, 12 | UC06, UC07, UC08 | Hàng chờ, duyệt, từ chối |
| 13 | UC13 | Thống kê |

## Kịch bản nghiệm thu xuyên suốt

| Mã | Thiết lập và thao tác | Kết quả cần quan sát |
|---|---|---|
| AT01 · UC01, 02, 12, 14 | Tạo quản lý mới, thử xem lịch trước khi đổi mật khẩu, đổi rồi thử phiên cũ | Lần đầu bị giới hạn, phiên cũ mất hiệu lực, phiên mới xem được lịch |
| AT02 · UC02–04 | SV tạo đơn chứa mục đích riêng. GV và quản lý cùng mở lịch | GV không thấy tên, mã đơn, mục đích. Quản lý thấy thông tin cần thiết. SV xem được đơn riêng |
| AT03 · UC03, 06, 07, 20 | SV đặt P1 09–11, GV đặt P1 10–12 sau đó. Duyệt GV | Hai đơn từng cùng chờ. GV được duyệt, SV nhận đúng lý do. V2 có hai thông báo |
| AT04 · UC06–08 | Lặp AT03 với SV gửi sau, duyệt SV trước | SV đứng đầu hàng, GV bị từ chối vì trùng lịch. Không có ưu tiên tự động |
| AT05 · UC05, 11 | Hủy vừa trước giờ và thử lại lúc bắt đầu | Chỉ lần hợp lệ thành công. Giữ người duyệt. Khung trống có thể được đặt lại |
| AT06 · UC03, 07 | Hai quản lý cùng duyệt hai đơn giao nhau từ hai phiên | Đúng một đơn APPROVED, một REJECTED, không có thông báo lặp. Cần chạy thử đồng thời ở PB-08 |
| AT07 · UC13, 18, 19 | Bảo trì trước một lịch, thử đặt sát biên và chồng giờ | Được đặt sát biên, chồng giờ bị chặn. Bảo trì không được cộng vào giờ duyệt |
| AT08 · UC09, 10, 15–17 | Nhập câu thiếu giờ, bổ sung, khóa phòng bận, tắt model rồi gửi biểu mẫu | Hỏi lại, tôn trọng khóa, giữ nháp. Không có bản ghi trước thao tác gửi riêng |
| AT09 · UC21–24 | Khóa tài khoản, thử lại phiên cũ, mã khôi phục và thao tác với quyền thiếu | Từ chối quyền cũ, ghi được audit đúng trường, không kích hoạt phiên bản AI ngoài thẩm quyền |
| AT10 · UC25, 26 | Khôi phục bản sao rồi mô phỏng bản mới không tương thích | Phát hiện trước chuyển đổi, vẫn chạy được bản tương thích với DB gốc |

Các kịch bản trên là tiêu chí nghiệm thu. [Bộ kiểm thử SQL](database/verify.mjs) chỉ kiểm tra phần dữ liệu. Các bước UI, chạy đồng thời, tích hợp model và phục hồi môi trường thật cần kiểm tra riêng theo Sprint.
