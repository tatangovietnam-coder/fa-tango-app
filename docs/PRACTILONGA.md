# Wednesday Practilonga • Hướng dẫn vận hành

## Khách và người tham dự

- Bấm flyer để đọc bản đầy đủ. Chọn **Gói nào của bạn?** để tìm gói theo tần suất, lịch công tác hoặc bạn nhảy. Có thể nhập câu hỏi riêng.
- Sau khi đăng nhập, mở **Điểm danh** ở đầu trang chủ hoặc giữa thanh dưới. Quét mã do nhân viên mở tại buổi tập, kiểm tra thông tin rồi xác nhận. Nếu cần hỗ trợ, đưa thẻ QR cá nhân hoặc đọc mã TT cho tiếp tân.
- Mở ảnh đại diện để xem gói, giao dịch và hành trình. Lịch sử cũ vẫn được giữ.
- **Vé đôi** (2 to Tango) dành cho hai người đã có tài khoản. Người thanh toán chọn đúng buổi và vai trò của mình, nhập mã TT của bạn nhảy rồi tạo một đơn chung. Kiểm tra mã trước khi chuyển tiền. Nếu nhập sai, báo admin từ chối đơn chưa thanh toán trước khi tạo lại. Mỗi người có một lượt cho buổi được chọn sau khi duyệt. Mỗi người điểm danh riêng, hệ thống dùng vé đôi trước gói cá nhân. Vé không chuyển sang tối khác.

## Host và tiếp tân

Mở Điểm danh, chọn buổi tập rồi hiển thị QR cho mọi người hoặc quét thẻ từng người. Tên hiển thị Host dùng cho quyền giáo viên cũ. Không cần cấp lại quyền. Tra cứu các hướng dẫn khác trong [Điểm danh và Drive](DIEM_DANH_VA_DRIVE.md). Mục Thẻ QR trước đây đã chuyển thành Điểm danh.

## Quản trị

- **Học viên → Quản lý nhân viên** để cấp hoặc thu hồi quyền Host và tiếp tân.
- **Giao dịch → Quản lý gói → Chỉnh sửa** để đặt vị trí trong danh sách, nhãn tiếng Việt và Anh, giá và trạng thái bán. Mục Phổ biến làm nổi bật thẻ. Giá đã chốt trên đơn cũ được giữ nguyên.
- **Giao dịch → Ưu đãi** để giảm tiền đơn chờ, tặng thêm buổi, gia hạn hoặc tặng một vé lẻ. Luôn kiểm tra đúng mã người nhận, nhập lý do và đọc lại hộp xác nhận. Chỉ giảm giá trước khi chuyển tiền. Sau khi giảm, nhắc khách mở lại VietQR. Vé đôi chỉ có hiệu lực cho buổi đã chọn, không nhận thêm buổi hoặc gia hạn. Khi gia hạn thẻ đã hết hạn còn buổi, ngày hiện tại là ngày đầu tiên của thời gian gia hạn.
- **Giao dịch → Banner** để thay flyer ở đầu trang hoặc thêm chương trình sau hai gói đầu. Tệp JPG, PNG hoặc WebP đến 740 KB. Liên kết đối tác cần bắt đầu bằng https://. Nếu để trống liên kết ở đầu trang, bấm ảnh để phóng to. Đặt thứ tự tăng dần, ngày bắt đầu và kết thúc theo giờ Việt Nam, bật hiển thị và lưu. Bỏ trống ngày nếu muốn hiển thị liên tục. Khi có nhiều banner cùng vị trí, dùng hai mũi tên để xem. Lượt bấm tính cả lượt lặp và lượt xem thử.
- Sau khi có flyer chính thức, sửa banner **Wednesday Practilonga** hiện có. Khi hết mùa Giáng sinh, đổi cả dòng giới thiệu và ảnh hoặc tắt hiển thị.

## Kỹ thuật

Áp dụng `supabase/practilonga.sql` đúng một lần sau `attendance_staff.sql` và `sheets.sql`. Script đặt lại thứ tự ban đầu và tạo banner mặc định. Không chạy lại trên dự án Ta.Tango đang hoạt động. Chạy `npm run verify` để kiểm tra bằng dữ liệu thử.
