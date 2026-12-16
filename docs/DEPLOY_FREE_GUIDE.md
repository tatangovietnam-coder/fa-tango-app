# Vận hành Ta.Tango

## Chạy ứng dụng

Dùng Node.js 24 và npm. Sau khi sao chép cấu hình mẫu vào `.env.local` trên máy mới, điền hai biến Supabase công khai. Giữ nguyên tệp môi trường nếu dự án đã có cấu hình.

```sh
npm ci
npm run dev
```

Truy cập [trang chủ trên máy](http://localhost:3000). Khi triển khai, dùng máy chủ hỗ trợ Next.js và hai API động. Đặt Site URL và Redirect URLs trong Supabase Auth cho đúng tên miền HTTPS của ứng dụng. Trình duyệt cần quyền camera và HTTPS hoặc localhost để quét QR.

## Dữ liệu và tài khoản

Dự án Ta.Tango hiện tại đã áp dụng bản nâng cấp. Không chạy lại tập lệnh thiết lập mới trên dự án này.

- Với cơ sở dữ liệu trống, chạy `supabase/ALL_IN_ONE_SETUP.sql` một lần trong Supabase SQL Editor.
- Dự án cũ đã chạy upgrade_tatango.sql cần chạy thêm registration_catalog.sql. Giữ đúng thứ tự. Mỗi đơn lưu một bản thông tin gói tại thời điểm tạo. Quản trị sửa tên, loại, giá, thời hạn, số buổi, bảo lưu, mô tả hoặc trạng thái tại **Giao dịch → Quản lý gói**. Đơn cũ và thẻ đã mua giữ quyền lợi ban đầu.
- Khi cần tạo lịch thứ Tư cho năm tiếp theo, chủ dự án chạy `select public.tt_schedule();`. Hàm bỏ qua thứ Tư đã có Practilonga.
- Triển khai hàm **ta-register** từ `supabase/functions/ta-register/index.ts` trên đúng dự án Supabase. Hàm nhận đăng ký trước khi có phiên đăng nhập nên đặt verify_jwt=false, tự kiểm tra apikey của dự án và hạn chế số lần tạo theo địa chỉ mạng. Khóa máy chủ chỉ được đọc trong Edge Function. Thiết lập Supabase Auth chung vẫn có thể giữ xác nhận email cho các luồng bên ngoài ứng dụng.
- Đăng ký từ trang web tạo tài khoản rồi đăng nhập ngay. Người mới chỉ khai ngày và tháng sinh. Ứng dụng lưu MM-DD và hiển thị DD/MM. Dữ liệu sinh nhật trước đây vẫn được bảo toàn.
- Email do người đăng ký tự khai, chưa kiểm chứng quyền sở hữu hộp thư. Hệ thống không tự cấp quyền nhân viên theo email. Chỉ chủ dự án cấp quyền qua SQL Editor sau khi xác minh đúng người và đúng UUID trong Authentication → Users. Không cấp dựa trên tên, email hay metadata. Ví dụ cấp quyền giáo viên sau khi xác minh UUID, thay giá trị minh họa trước khi thực hiện.

```sql
update public.profiles set role='teacher' where id='UUID_CUA_GIAO_VIEN'::uuid and role='student';
```

Để thu hồi quyền, đổi vai trò về student cho đúng UUID. Quản trị có thể quét QR, mở mục ôn bài và nhận xét từ hồ sơ. Giáo viên không có quyền duyệt tiền. Để thay mật khẩu, mở hồ sơ và chọn **Đổi mật khẩu**.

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
