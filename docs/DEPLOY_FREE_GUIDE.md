# Vận hành Ta.Tango

## Chạy ứng dụng

Dùng Node.js 24 và npm. Sau khi sao chép cấu hình mẫu vào `.env.local` trên máy mới, điền hai biến Supabase công khai. Giữ nguyên tệp môi trường nếu dự án đã có cấu hình.

```sh
npm ci
npm run dev
```

Truy cập [trang chủ trên máy](http://localhost:3000). Khi triển khai, dùng máy chủ hỗ trợ Next.js và hai API động. Đặt Site URL và Redirect URLs trong Supabase Auth cho đúng tên miền HTTPS của ứng dụng. Bật xác nhận email và đặt độ dài mật khẩu tối thiểu 8 ký tự trong Supabase Auth. Trình duyệt cần quyền camera và HTTPS hoặc localhost để quét QR.

## Dữ liệu và tài khoản

Dự án Ta.Tango hiện tại đã áp dụng bản nâng cấp. Không chạy lại tập lệnh thiết lập mới trên dự án này.

- Với cơ sở dữ liệu trống, chạy `supabase/ALL_IN_ONE_SETUP.sql` một lần trong Supabase SQL Editor.
- Với dự án đang dùng cấu trúc cũ, sao lưu trước khi chạy `supabase/upgrade_tatango.sql`. Tập lệnh tạo lịch thứ Tư cho 365 ngày từ ngày chạy. Khi cần bổ sung năm sau, chủ dự án chạy `select public.tt_schedule();`. Hàm bỏ qua thứ Tư đã có lịch Practilonga.
- Người mới đăng ký qua **Đăng nhập → Đăng ký**, xác nhận email rồi đăng nhập. Hệ thống mặc định tạo hồ sơ học viên. Mã học viên và mã QR được sinh trong cơ sở dữ liệu.
- Chủ dự án cấp quyền có chủ đích qua SQL Editor. Thay địa chỉ ví dụ bằng email đã xác minh đúng người. Đổi `teacher` thành `admin` chỉ khi cần quyền duyệt tiền và xem thông tin học viên.

```sql
insert into public.tt_staff_invites(email,role)
values (lower('giaovien@example.com'),'teacher')
on conflict(email) do update set role=excluded.role;
```

Lời mời được sử dụng một lần khi tải hồ sơ cho email đã xác nhận. Để thu hồi quyền, xóa lời mời chưa dùng và đổi `profiles.role` của đúng UUID thành `student`. Tài khoản quản trị có thể quét QR, mở mục ôn bài và nhận xét từ hồ sơ. Giáo viên không có quyền duyệt tiền.

## Đối soát thủ công

1. Học viên chọn gói, áp ưu đãi và tạo đơn. Hệ thống lưu số tiền, mã chuyển khoản và tài khoản nhận rồi hiển thị VietQR. Mở lại đơn trong **Thẻ QR** nếu cần.
2. Quản trị vào **Giao dịch**. Đối chiếu tiền thực nhận trên sao kê với số tài khoản, số tiền và nội dung của đơn. Nhập mã giao dịch ngân hàng rồi bấm **Xác nhận & cấp gói**. Nếu cần sửa một đơn chưa trả tiền, từ chối đơn sai trước khi tạo đơn khác.
3. Đơn được duyệt và gói được cấp trong cùng một giao dịch PostgreSQL. Mã ngân hàng đã dùng không thể duyệt cho đơn khác. Đơn đã từ chối không tự mở lại. Nếu tiền đến sau khi từ chối, cần đối chiếu và xử lý riêng.
4. Trong **Học viên**, chọn bộ lọc gói và mở từng học viên để xem số buổi, thời hạn, lớp, thời điểm, người điểm danh và phương thức. Xuất CSV trong **Chăm sóc**.

## Bật đối soát tự động

VietQR tạo nội dung chuyển khoản. Để nhận thông báo tiền vào, triển khai Next.js lên HTTPS và liên kết tài khoản nhận tiền với SePay.

1. Cấu hình biến máy chủ `SUPABASE_SERVICE_ROLE_KEY` với khóa máy chủ của **đúng dự án**. Cấu hình `SEPAY_WEBHOOK_SECRET` với bí mật riêng cho webhook sản xuất. Không dùng tiền tố `NEXT_PUBLIC_` cho hai biến này. Không gửi khóa qua chat hoặc đưa vào Git.
2. Trong SePay, tạo webhook báo **tiền vào** cho đúng tài khoản. Dùng POST JSON tới `https://<ten-mien-cua-ban>/api/sepay` với HMAC-SHA256 và bí mật đã đặt. Mã trong nội dung chuyển khoản có dạng `TT` và 14 ký tự hệ thập lục phân. Đảm bảo ngân hàng gửi đúng mã và tên ngân hàng trong trường `gateway` khớp với mã ngân hàng tại mục cài đặt.
3. Khởi động lại bản triển khai. Trước khi mở thanh toán, kiểm thử một đơn kiểm soát đầu cuối với chủ tài khoản. Kiểm tra lịch sử webhook trong SePay và xác nhận gói chỉ được cấp một lần kể cả khi gửi lại.
4. Yêu cầu thiếu cấu hình trả 503. Sai chữ ký, thời gian lệch quá 5 phút hoặc dữ liệu không hợp lệ không được cấp gói. Khi không khớp số tiền, ngân hàng, tài khoản hoặc nội dung, kiểm tra lịch sử gửi và đối chiếu thủ công.

Tham khảo [xác thực HMAC của SePay](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc) và [hướng dẫn kết nối webhook](https://developer.sepay.vn/vi/sepay-webhooks).

## Tư vấn gói

Mặc định ứng dụng phân loại câu hỏi tiếng Việt và Anh tại máy, đọc gói đang mở và gợi ý theo tần suất. Muốn hỗ trợ hội thoại tự do bằng Gemini, cấu hình `GEMINI_API_KEY` và chọn `GEMINI_MODEL` trên máy chủ. Khi bật, nội dung câu hỏi và danh mục được gửi tới Gemini. Không nhập thông tin tài khoản hoặc giao dịch trong ô tư vấn.

## Kiểm thử

- `npm run typecheck` kiểm tra TypeScript. `npm run build` tạo bản chạy production.
- `npm test` chạy các kiểm thử PostgreSQL trong bộ nhớ và kiểm thử chữ ký. Dữ liệu ưu đãi mẫu có hạn sử dụng, cần cập nhật ngày trong dữ liệu thử nếu đã hết hạn.
- `npm run test:browser` cần Chrome và ứng dụng chạy trên cổng 3000. Kiểm thử thay thế Supabase Auth bằng tài khoản mô phỏng, chạy các hàm PostgreSQL thật trên PGlite và chặn giao dịch ra bên ngoài. Không dùng dữ liệu cá nhân thật.
