# Hướng dẫn Đưa App Fa TANGO lên Internet MIỄN PHÍ 100% (Trong 10 Phút)

Ứng dụng **Fa TANGO — Wednesday Practilonga** đã được cấu hình sẵn tài khoản nhận học phí VietQR:
* **Ngân hàng:** ACB
* **Số tài khoản:** `35187249`
* **Chủ tài khoản:** `TA QUOC DUNG`

Chi phí vận hành cho **200–500 học viên**: **0 VNĐ/tháng**.

---

## Bước 1: Tạo Database Miễn phí trên Supabase (3 phút)
1. Truy cập https://supabase.com → đăng nhập bằng tài khoản Google/GitHub → bấm **New Project** (chọn Region: **Singapore** để nhanh nhất tại Việt Nam).
2. Vào mục **SQL Editor** → bấm **New Query** → mở file `supabase/supabase_schema.sql` trong dự án này, copy toàn bộ và dán vào → bấm **Run**.
   * Toàn bộ 12 bảng (`profiles`, `packages`, `user_passes`, `promotions`, `studio_settings`, `payments`, `classes`, `enrollments`, `attendance`, `class_recaps`, `student_feedbacks`, `teacher_evaluations`, `care_logs`) sẽ được tạo xong ngay lập tức.
3. Vào **Project Settings → API**, lưu lại 2 thông số:
   * `Project URL` → dùng cho `NEXT_PUBLIC_SUPABASE_URL`
   * `anon public key` → dùng cho `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Bước 2: Đưa mã nguồn lên GitHub & Deploy Miễn phí trên Vercel (5 phút)
1. Tạo 1 repository mới (Private hoặc Public) trên https://github.com và đẩy thư mục `fa-tango-app` lên đó.
2. Truy cập https://vercel.com → đăng nhập bằng GitHub → bấm **Add New Project** → chọn repo `fa-tango-app`.
3. Ở mục **Environment Variables**, thêm các biến sau:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
   NEXT_PUBLIC_VIETQR_BANK_ID=ACB
   NEXT_PUBLIC_VIETQR_ACCOUNT_NO=35187249
   NEXT_PUBLIC_VIETQR_ACCOUNT_NAME=TA QUOC DUNG
   GEMINI_API_KEY=   # (Tùy chọn: lấy miễn phí tại https://aistudio.google.com/apikey)
   ```
4. Bấm **Deploy** → sau ~2 phút bạn sẽ có link HTTPS chính thức dạng `https://fa-tango-app.vercel.app` (có sẵn HTTPS để điện thoại mở Camera quét QR).

---

## Bước 3: Hướng dẫn Học viên cài lên Màn hình chính điện thoại (PWA — 0đ App Store)
* **Trên iPhone (Safari):** Mở link app → bấm nút **Chia sẻ (Share)** ở giữa phía dưới → chọn **"Thêm vào MH chính" (Add to Home Screen)** → hiện icon Logo **Fa TANGO** như app thật.
* **Trên Android (Chrome):** Mở link app → bấm dấu **3 chấm** góc trên phải → chọn **"Cài đặt ứng dụng" (Install App)**.

---

## Mẹo vận hành thực tế tại Wednesday Practilonga (CECI)
1. **In 1 tấm QR đặt tại bàn tiếp tân** dẫn thẳng tới link `https://fa-tango-app.vercel.app` để học viên mới quét đăng ký & xem gói **First-Time 80,000đ**.
2. **Thay đổi gói / khuyến mãi / STK:** Không cần sửa code — Admin chỉ cần mở tab **Duyệt phí → Gói & Promo / Cài đặt** ngay trên điện thoại.
3. **Báo cáo cuối tháng:** Vào **Quản trị → Chăm sóc → Xuất CSV** để mở thẳng bằng Microsoft Excel (đã hỗ trợ tiếng Việt có dấu chuẩn UTF-8).
