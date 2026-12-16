# Ta.Tango • Điểm danh và báo cáo

## Cấp quyền nhân viên

1. Nhân viên tự đăng ký và mở Thẻ QR trên máy của họ. Admin đối chiếu mã học viên trực tiếp vì email tự khai chưa được xác minh.
2. Trong Học viên → Quản lý nhân viên, tìm đúng mã và kiểm tra họ tên. Chọn Tiếp tân hoặc Giáo viên và xác nhận. Để thu hồi, chọn Thu hồi quyền trên đúng tài khoản. Tài khoản trở về Học viên. Không cấp thêm quản trị qua giao diện này.
3. Nhân viên mở lại ứng dụng để tải giao diện mới. Máy chủ kiểm tra quyền mỗi lần thao tác. Thay đổi vai trò được lưu trong nhật ký. Tiếp tân được điểm danh lớp trong ngày, giáo viên phụ trách lớp được phân công và lớp chưa phân giáo viên.

## Tại phòng tập

- Nhân viên vào Quét QR, chọn đúng lớp hôm nay và bấm Hiện QR cho học viên tự quét. Mã chỉ được tạo trong khoảng 30 phút trước giờ học đến hết buổi theo giờ Việt Nam. Giữ màn hình mở để mã tự đổi mỗi 90 giây. Khi đóng màn hình mã đã phát có thể dùng đến khi hết hạn.
- Học viên vào Thẻ QR → Quét mã lớp, cho phép dùng camera, kiểm tra lớp và bấm Xác nhận điểm danh trước khi mã đổi. Nếu quá hạn, quét lại. Nếu camera không hoạt động, đưa thẻ cho nhân viên quét hoặc đọc mã học viên.
- Một tài khoản chỉ điểm danh một lần cho cùng một lớp. Mã động có thể bị chụp và gửi trong thời gian còn hiệu lực. Nhân viên đối chiếu danh sách tại chỗ. Lượt cũ chưa ghi số dư trước và sau, gói không giới hạn cũng để trống số dư.

## Google Sheets

- Admin mở Chăm sóc → Dashboard Google Sheets. Mục Thiết lập đồng bộ mỗi 5 phút có nút Tạo mã Apps Script. Mỗi mã mới vô hiệu mã cũ. Giữ mã riêng tư và chỉ dán vào đúng tệp báo cáo. Không đưa mã đã tạo vào Git hay tin nhắn.
- Trên máy tính, trong bảng chọn Tiện ích mở rộng → Apps Script. Dán mã vào dự án gắn với bảng, lưu, chọn hàm caiDat, nhấn Chạy rồi kiểm tra và cấp quyền khi Google yêu cầu. Dùng một tài khoản cài đặt duy nhất. Hàm chạy thử trước khi đặt lịch. Kiểm tra ô D2 trang Tổng quan sau khi chạy và sau vòng 5 phút tiếp theo.
- Báo cáo lấy lại dữ liệu từ ứng dụng, thay các dòng chi tiết theo trạng thái hiện tại, kể cả khi đơn đổi trạng thái. Google Sheets không ghi ngược vào hệ thống. Chỉ sửa dữ liệu qua app. Không đổi tên, vị trí cột hoặc thêm dữ liệu thủ công vào các trang chi tiết.
- Dừng bằng nút Ngắt đồng bộ trên app, sau đó xóa trình kích hoạt dongBoTaTango trong Apps Script. Việc ngắt không xóa dữ liệu cũ. Nếu chia sẻ tệp với người khác, mã kết nối có thể bị lộ. Giữ quyền riêng tư của bảng và thư mục.
- Khi ô D2 không thay đổi, kiểm tra Nhật ký thực thi Apps Script, quyền chia sẻ, tên trang tính và trạng thái mã. Cài lại bằng mã mới nếu cần. Không chia sẻ thông tin đăng nhập khi báo lỗi.

## Cài đặt kỹ thuật

Áp dụng `attendance_staff.sql` sau `registration_catalog.sql` hoặc bản `ALL_IN_ONE_SETUP.sql` hiện có, sau đó áp dụng `sheets.sql`. Hai bản nâng cấp đã được áp dụng cho dự án Ta.Tango. Tệp mẫu đồng bộ gắn với ID bảng Ta.Tango, chỉ nhận hai tài khoản Drive đã duyệt. Khi chuyển dự án cần cấu hình lại bảng đích và quyền đọc. Chạy `npm run verify` với Chrome trước khi phát hành.
