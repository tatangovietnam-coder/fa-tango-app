-- ============================================================================
-- Fa TANGO — Wednesday Practilonga (CECI)
-- Seed Data SQL — Chạy ngay sau supabase_schema.sql trong Supabase SQL Editor
-- ============================================================================

-- 1. Cấu hình Studio & Tài khoản VietQR chính thức (ACB 35187249 - TA QUOC DUNG)
insert into public.studio_settings (
  id, studio_name, venue_name, venue_address, bank_id, bank_account_no, bank_account_name
) values (
  1,
  'Fa TANGO — Wednesday Practilonga',
  'CECI Dance Studio',
  'CECI · 8:00–11:00 PM Every Wednesday',
  'ACB',
  '35187249',
  'TA QUOC DUNG'
) on conflict (id) do update set
  bank_id = excluded.bank_id,
  bank_account_no = excluded.bank_account_no,
  bank_account_name = excluded.bank_account_name;

-- 2. 7 Gói giá chính thức (neo tại 130,000đ Walk-In)
insert into public.packages (
  code, category, name_vi, name_en, credits, duration_days, price_vnd, effective_rate_vnd,
  savings_percent, validity_vi, validity_en, best_for_vi, best_for_en,
  freeze_days_allowed, one_time_only, badge_vi, badge_en, is_popular, is_active, sort_order
) values
  ('FIRST80', 'first_time', 'Vé Trải Nghiệm Lần Đầu', 'First-Time Pass', 1, 30, 80000, 80000, 38.5,
   'Chỉ áp dụng cho lần đầu tiên (1 lần/người)', 'First visit only (1x per person)',
   'Người mới & dancer từ CLB khác lần đầu đến CECI', 'Newcomers & cross-club dancers trying CECI',
   0, true, 'Ưu đãi lần đầu -38.5%', 'First Visit -38.5%', false, true, 1),
  ('WALKIN', 'single', 'Vé Lẻ Walk-In', 'Walk-In Pass', 1, 7, 130000, 130000, 0,
   '1 buổi lẻ (20:00 – 23:00 Thứ Tư)', 'Single entry (8:00 – 11:00 PM Wed)',
   'Khách ghé thăm hoặc đi nhảy không thường xuyên', 'Occasional drop-ins & visitors',
   0, false, null, null, false, true, 2),
  ('PACK10', 'session_pack', 'Gói 10 Buổi', '10-Session Pass', 10, 90, 1050000, 105000, 19.2,
   'Hạn dùng 3 tháng (~13 tối Thứ Tư)', 'Valid for 3 months (~13 Weds)',
   'Học viên đi đều ~3 buổi/tháng', 'Regulars attending ~3 times a month',
   0, false, null, null, false, true, 3),
  ('PACK15', 'session_pack', 'Gói 15 Buổi', '15-Session Pass', 15, 180, 1500000, 100000, 23.1,
   'Hạn dùng 6 tháng (~26 tối Thứ Tư)', 'Valid for 6 months (~26 Weds)',
   'Người bận rộn cần thời hạn linh hoạt 6 tháng', 'Busy dancers wanting a 6-month buffer',
   0, false, 'Linh hoạt nhất', 'Most Flexible', false, true, 4),
  ('PACK20', 'session_pack', 'Gói 20 Buổi', '20-Session Pass', 20, 240, 1900000, 95000, 26.9,
   'Hạn dùng 8 tháng (~35 tối Thứ Tư)', 'Valid for 8 months (~35 Weds)',
   'Dancer đi đều & expats hay đi công tác/du lịch', 'Frequent movers & expats who travel',
   0, false, null, null, false, true, 5),
  ('UNL3M', 'unlimited', 'Gói Không Giới Hạn 3 Tháng', 'Three-Month Pass (Unlimited)', null, 90, 1150000, 88500, 32.0,
   'Không giới hạn tối Thứ Tư trong 3 tháng', '3 months unlimited Wednesdays',
   'Đi nhảy hàng tuần (hòa vốn ngay từ buổi thứ 9)', 'Dedicated weekly dancers (breaks even at 9 visits)',
   0, false, 'Phổ biến nhất', 'Most Popular', true, true, 6),
  ('UNL6M', 'unlimited', 'Gói Không Giới Hạn 6 Tháng', 'Six-Month Pass (Unlimited)', null, 180, 2150000, 82700, 36.4,
   'Không giới hạn 6 tháng + 1 lần bảo lưu 2 tuần miễn phí', '6 months unlimited Wednesdays + 1 free 2-week freeze',
   'Thành viên nòng cốt (hòa vốn từ buổi thứ 17)', 'Core hub members (breaks even at 17 visits)',
   14, false, 'Tiết kiệm nhất · 82.7k/buổi', 'Best Value · 82.7k/night', false, true, 7)
on conflict (code) do nothing;

-- 3. Khuyến mãi mẫu
insert into public.promotions (code, title_vi, title_en, discount_type, discount_value, valid_until, is_active)
values
  ('TANGOBDAY', 'Quà Sinh Nhật — Tặng 1 tối Wednesday Practilonga miễn phí', 'Birthday Gift — 1 Free Wednesday Practilonga Entry', 'bonus_session', 1, '2027-12-31', true),
  ('BRINGFRIEND', 'Đi cùng bạn mới — Giảm ngay 50,000đ khi mua gói từ 10 buổi', 'Bring a Friend — 50,000 VND off any 10+ Session Pass', 'fixed_vnd', 50000, '2027-06-30', true)
on conflict (code) do nothing;
