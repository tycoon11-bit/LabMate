# Quy trình làm việc và tiêu chuẩn hoàn thành

[Danh mục](README.md) · [Product Backlog](BACKLOG.md) · [Sprint 1](SPRINT-01.md)

Áp dụng Agile theo Scrum, tham chiếu [Scrum Guide](https://scrumguides.org/scrum-guide.html). Sprint 5 ngày, cách ghi mã, bảng trạng thái và ước lượng giờ là lựa chọn cho LabMate. Với một người phát triển, có thể tự cập nhật bảng mỗi ngày và hẹn người quyết định sản phẩm tham gia Planning, Review và xử lý các quyết định nghiệp vụ.

## Trách nhiệm

| Trách nhiệm | Việc cần thực hiện |
|---|---|
| Product Owner | Xác định giá trị cần đạt, sắp thứ tự Product Backlog, giải quyết giả định nghiệp vụ và thu phản hồi |
| Developers | Dự báo khối lượng, lập và cập nhật Sprint Backlog, xây dựng, kiểm thử và bảo đảm Definition of Done |
| Scrum Master | Giúp nhóm duy trì nhịp Scrum, tháo gỡ trở ngại và theo dõi việc cải tiến |
| Người dùng thử | Sinh viên, giảng viên, quản lý và vận hành phản hồi trên bản chạy được |

Chưa phân công cá nhân. Ghi người đảm nhận ở buổi Planning đầu tiên. Nếu cùng một người kiêm nhiệm thì ghi rõ trách nhiệm nào đang được thực hiện.

## Trình tự mỗi Sprint

1. **Chuẩn bị Product Backlog.** Xác nhận mục tiêu sản phẩm, xem phản hồi mới và sắp xếp lại theo giá trị, rủi ro, phụ thuộc. Refinement diễn ra liên tục. Chia nhỏ việc quá lớn trước khi chọn.
2. **Sprint Planning.** Thống nhất vì sao Sprint có giá trị, chọn việc khả thi theo năng lực, xác lập Sprint Goal và kế hoạch thực hiện. Đầu ra là Sprint Backlog gồm mục tiêu, các mục đã chọn và kế hoạch. Sprint đầu bắt đầu bằng Planning.
3. **Phát triển và Daily Scrum.** Mỗi ngày làm việc dành tối đa 15 phút nhìn lại tiến độ tới mục tiêu, phát hiện trở ngại, điều chỉnh kế hoạch. Làm một phần nhỏ từ đầu đến cuối, kiểm thử và tích hợp ngay. Trao đổi với Product Owner khi cần thay đổi phạm vi.
4. **Sprint Review.** Trình diễn phần đã đạt DoD cho người dùng liên quan, cùng kiểm tra giá trị và cập nhật Product Backlog. Ghi rõ phần chưa đạt. Review không thay thế kiểm thử hoặc quyết định mở truy cập thật.
5. **Sprint Retrospective.** Kết thúc Sprint bằng việc xem lại cách phối hợp, công cụ, chất lượng và trở ngại. Chọn một cải tiến cụ thể cho Sprint tới, người thực hiện và cách kiểm tra hiệu quả.
6. **Lặp lại.** Sprint tiếp theo bắt đầu sau Sprint trước. Mục chưa hoàn thành quay về Product Backlog để sắp lại, không tự động cam kết sang Sprint mới.

## Checklist trước khi chọn việc

- Người dùng và kết quả mong muốn rõ ràng. Có thể chỉ ra tình huống thành công và ít nhất một tình huống lỗi.
- Các thay đổi so với [FR, BR và giả định gốc](../SYSTEM_SPECIFICATION.md) đã được nhận diện. Người quyết định nghiệp vụ đã chốt các điểm ảnh hưởng trực tiếp đến việc được chọn.
- Có dữ liệu thử, biết phụ thuộc, phạm vi ngoài Sprint, bằng chứng cần thu và ước lượng đủ nhỏ. Chỉ lấy các AC gắn với PB đang làm.

## Theo dõi một việc

Dùng các trạng thái **Chờ Planning → Sẵn sàng → Đang làm → Kiểm tra → Hoàn thành**. Khi bị chặn, ghi nguyên nhân, người có thể xử lý và lịch kiểm tra lại. Với một người phát triển, khuyến nghị chỉ giữ một mục đang làm. Không lấy số file, dòng code hay tỷ lệ train làm thước đo giá trị sản phẩm.

Ví dụ đường truy vết cho quyền riêng tư là PB-04 → FR-02 và A-10 sửa đổi → M03-AC2 → test kiểm tra JSON lịch phòng của sinh viên → kết quả demo trong Review.

## Definition of Done dùng chung

Một hạng mục được ghi Hoàn thành khi các kiểm tra áp dụng bên dưới đều đạt. Nếu một mục không áp dụng, ghi lý do. Phần tích hợp sẵn sàng dùng trong phạm vi đã chốt.

- [ ] Các AC đã chọn có kết quả kiểm chứng. Đã kiểm tra trường hợp đúng, sai, biên và quyền truy cập liên quan.
- [ ] Thay đổi đã tích hợp, diff được rà soát, không lẫn file ngoài phạm vi hoặc dữ liệu thật. Người phát triển tự kiểm tra khi làm một mình.
- [ ] Có test hồi quy phù hợp. Backend chạy test trên DB tạm. Client build được nếu có thay đổi giao diện. Khi thay đổi nhiều lớp, kiểm tra luồng xuyên suốt bằng vai trò thực tế trên fixture.
- [ ] Dữ liệu nhạy cảm không xuất hiện trong bundle, log hay phản hồi ngoài phạm vi. Thay đổi schema có cách kiểm tra nâng cấp và phục hồi. Tính năng AI có phương án quay về form.
- [ ] Tài liệu, hướng dẫn chạy và mục backlog đã cập nhật. Bằng chứng ghi rõ phiên bản, môi trường, kết quả và giới hạn còn lại.

## Quy ước kỹ thuật xuyên module

- Mã Mxx-Rn là quy tắc, Mxx-ACn là tiêu chí nghiệm thu. Với chức năng đã có, giữ truy vết FR/BR. Với thay đổi mới, đồng bộ đặc tả hệ thống khi quyết định được thông qua.
- Giữ luồng route → service → repository. Route kiểm tra đầu vào, service thực thi quy tắc, repository dùng truy vấn tham số. Giữ định dạng lỗi `{"error":{"code":"...","message":"..."}}`. Mặc định 400 cho dữ liệu sai, 401 khi thiếu phiên, 403 khi thiếu quyền, 404 khi không có tài nguyên, 409 khi xung đột.
- Dùng ngày và giờ đặt theo Asia/Ho_Chi_Minh, thời điểm sự kiện UTC. Hai khung giờ chạm biên được phép. Không tin cậy dữ liệu quyền hoặc kết quả kiểm tra lịch từ client hay model.
- Khi thiết kế PB-05 và PB-06, tham khảo OWASP về [quản lý phiên](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) và [xác thực](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html). Khi triển khai PB-07, đối chiếu [SQLite Online Backup](https://sqlite.org/backup.html).

## Mốc kiểm tra trước một lần phát hành Internet

Đây là đề xuất riêng cho LabMate. Sau PB-09, xem xét bằng chứng trên staging về cô lập dữ liệu, phiên, phân quyền, HTTPS, giám sát, kiểm tra đồng thời, sao lưu, khôi phục và quay lui. Xác nhận đã có cách cấp hoặc thu hồi tài khoản, người trực và quy trình xử lý sự cố trước khi dùng dữ liệu thật. Khi chưa có bằng chứng chất lượng AI thì giữ form đặt phòng làm đường sử dụng chính.
