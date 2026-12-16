# Fa TANGO — Wednesday Practilonga App
## Quy trình Xây dựng Dự án & Bộ Nhận diện Màu sắc (v1.0 — 100% Free Tier)

---

## 1. Concept Màu sắc & Thương hiệu (Trích xuất từ Logo chính thức)

Logo **WEDNESDAY PRACTILONGA — hosted by Fa TANGO** mang tinh thần Tango hiện đại, ấm áp, tràn đầy sức sống và kết nối (vòng lặp vô cực + bông hồng Tango):

| Vai trò màu | Tên màu | Mã Hex | Ứng dụng trong App |
| :--- | :--- | :--- | :--- |
| **Primary (Chủ đạo)** | Deep Tango Teal | `#0D7A72` | Thanh điều hướng, nút hành động chính, thẻ Leader, tiêu đề nổi bật |
| **Primary Deep** | Midnight Teal | `#074E49` | Nền thẻ QR Pass, gradient tối, trạng thái hover |
| **Accent 1 (Nổi bật)** | Coral Rose | `#F24B59` | Nút CTA quan trọng, thẻ Follower, thông báo chăm sóc, trái tim/streak |
| **Accent 2 (Ấm áp)** | Sunset Orange | `#F77F38` | Gradient dải lụa (Teal → Orange → Rose), badge cấp độ, điểm nhấn nút |
| **Accent 3 (Vinh danh)** | Golden Amber | `#F4B93B` | Huy hiệu cột mốc (Milestones 10/30/50/100 buổi), sao đánh giá, chúc mừng |
| **Light Surface** | Warm Ivory | `#FAF8F5` | Nền chính chế độ Sáng (giúp logo nền trắng hòa quyện tự nhiên) |
| **Dark Surface** | Deep Obsidian Teal | `#0B1515` | Nền chính chế độ Tối (hài hòa với sắc xanh ngọc của logo) |
| **Text Ink** | Charcoal | `#1E2424` | Chữ chính trên nền sáng, độ tương phản cao trên điện thoại |

---

## 2. Kiến trúc Vận hành 0đ/tháng (200–500 Học viên)

* **Frontend & PWA:** Next.js (App Router) + TypeScript + Tailwind CSS → Deploy miễn phí trên **Vercel Hobby** (có sẵn HTTPS để mở camera quét QR).
* **Database & Auth:** **Supabase Free Tier** (PostgreSQL + RLS + 50.000 MAU).
* **Thanh toán 0đ phí giao dịch:** Tạo mã **VietQR động** qua `img.vietqr.io`.
* **Nhắc lịch 0đ:** Xuất file lịch **`.ics`** (nhập 1 chạm vào lịch iPhone/Android) + mẫu tin nhắn Zalo/WhatsApp copy 1 chạm.

---

## 3. Lộ trình 5 Bước (Phiên bản 1 — Core + Chăm sóc Học viên)

- [x] **Bước 1 — Nền tảng & Nhận diện (Hiện tại):**
  - Khởi tạo dự án Next.js + Tailwind + cấu hình PWA (`manifest.json`).
  - Bộ màu thương hiệu **Fa TANGO** (Light/Dark Mode) + Logo chính thức.
  - Hệ thống song ngữ **VI / EN** (1 chạm) + Layout Mobile 1 tay (Bottom Navigation).
  - Thanh chuyển nhanh 3 vai trò demo (**Học viên / Giáo viên / Admin**) + Dữ liệu mẫu (Seed data).
  - File `supabase/supabase_schema.sql` sẵn sàng tạo bảng trên Supabase.
- [x] **Bước 2 — Home Care Hub & Đăng ký lớp thông minh:**
  - Thẻ QR cá nhân (My Pass), nhắc buổi học sắp tới + xuất file `.ics`.
  - Cảnh báo sắp hết buổi (≤ 2 buổi), thiệp chúc mừng sinh nhật & cột mốc, nút Bảo lưu 2 tuần (Freeze) cho gói 6M Unlimited.
  - Đăng ký lớp theo tuần có cân bằng **Leader / Follower**, tự động **Waitlist**, hỗ trợ đăng ký cùng bạn nhảy (Partner).
- [x] **Bước 3 — Thanh toán VietQR (ACB 35187249) & Quản lý Gói linh hoạt + AI Concierge:**
  - Cập nhật đủ 7 gói giá chuẩn CECI (80k First-Time → 2,150k 6M Unlimited), tự sinh mã **VietQR ACB 35187249 — TA QUOC DUNG**.
  - Admin duyệt 1 chạm (hạn thẻ tính từ buổi check-in đầu tiên), tự thêm/sửa gói & khuyến mãi không cần sửa code.
  - Trợ lý **Fa TANGO AI Concierge** 2 lớp miễn phí (tư vấn gói thông minh tức thì + cổng Gemini API Free).
- [x] **Bước 4 — Camera Quét QR Điểm danh, Đánh giá 2 chiều & Hành trình tiến bộ:**
  - Giáo viên/Tiếp tân mở camera quét QR học viên → tự kích hoạt hạn gói ở lần quét đầu + bán vé nhanh tại quầy (80k/130k).
  - Học viên đánh giá buổi học (1–5 sao) & xem **Class Recap** (ghi chú + video ngắn).
  - Giáo viên chấm 5 kỹ năng Tango → Học viên xem biểu đồ Radar **My Tango Journey**.
- [x] **Bước 5 — Admin Care Radar, Xuất CSV & Triển khai miễn phí:**
  - Radar lọc học viên sắp hết buổi / vắng > 14 ngày / sinh nhật + copy mẫu tin nhắn Zalo/WhatsApp song ngữ 1 chạm.
  - Xuất báo cáo CSV chuẩn Excel tiếng Việt & hướng dẫn deploy miễn phí trong `docs/DEPLOY_FREE_GUIDE.md`.

> **Giai đoạn 2 (Mở rộng sau khi ổn định):** Module Tổ chức thi đấu, Giám khảo chấm điểm điện tử, Hall of Fame & E-Certificate.
