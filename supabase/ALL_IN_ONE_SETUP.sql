-- ============================================================================
-- Fa TANGO â€” Wednesday Practilonga App
-- Supabase PostgreSQL Schema (v1.0 â€” Core + Student Care)
-- Free Tier Optimized (200â€“500 students, Bilingual VI/EN)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES (Há»c viÃªn, GiÃ¡o viÃªn, Quáº£n trá»‹ viÃªn)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  student_code text unique not null,              -- VD: FT-0018
  full_name text not null,
  phone text,
  birthday date,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  dance_role text not null default 'follower' check (dance_role in ('leader', 'follower', 'both')),
  level text not null default 'beginner' check (level in ('beginner', 'improver', 'intermediate', 'advanced')),
  remaining_credits integer not null default 0,
  credits_expires_at date,
  total_attended integer not null default 0,
  current_streak integer not null default 0,
  qr_token text unique not null default encode(gen_random_bytes(12), 'hex'),
  preferred_lang text not null default 'vi' check (preferred_lang in ('vi', 'en')),
  last_attended_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. PACKAGES (GÃ³i buá»•i há»c / Tháº» táº­p â€” Admin thÃªm/sá»­a linh hoáº¡t khÃ´ng cáº§n sá»­a code)
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,                      -- VD: FIRST80, WALKIN, PACK10, PACK15, PACK20, UNL3M, UNL6M
  category text not null check (category in ('single', 'first_time', 'session_pack', 'unlimited')),
  name_vi text not null,
  name_en text not null,
  credits integer,                                -- NULL = KhÃ´ng giá»›i háº¡n (Unlimited Wednesdays)
  duration_days integer not null default 90,
  price_vnd integer not null,
  effective_rate_vnd integer not null,
  savings_percent numeric(5,2) default 0,
  validity_vi text not null,
  validity_en text not null,
  best_for_vi text not null,
  best_for_en text not null,
  freeze_days_allowed integer not null default 0, -- VD: 14 ngÃ y cho gÃ³i 6-Month Unlimited
  one_time_only boolean not null default false,   -- TRUE cho First-Time Pass (80k)
  badge_vi text,
  badge_en text,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2B. USER PASSES (KÃ­ch hoáº¡t háº¡n dÃ¹ng tá»« buá»•i quÃ©t QR Ä‘áº§u tiÃªn + Báº£o lÆ°u Freeze)
create table if not exists public.user_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.packages(id),
  remaining_credits integer,                      -- NULL náº¿u lÃ  gÃ³i Unlimited
  duration_days integer not null default 90,
  starts_at date,                                 -- NULL khi chÆ°a check-in buá»•i Ä‘áº§u tiÃªn
  expires_at date,                                -- Tá»± tÃ­nh = first_checkin_date + duration_days
  freeze_days_allowed integer not null default 0,
  freeze_used boolean not null default false,
  freeze_start date,
  freeze_end date,
  status text not null default 'pending_activation'
    check (status in ('pending_activation', 'active', 'frozen', 'expired', 'exhausted')),
  created_at timestamptz not null default now()
);

-- 2D. STUDIO SETTINGS (Admin tá»± sá»­a STK VietQR, Ä‘á»‹a Ä‘iá»ƒm CECI khÃ´ng cáº§n sá»­a code)
create table if not exists public.studio_settings (
  id integer primary key default 1 check (id = 1),
  studio_name text not null default 'Fa TANGO â€” Wednesday Practilonga',
  venue_name text not null default 'CECI Dance Studio',
  venue_address text not null default 'CECI Â· Ho Chi Minh City (8:00â€“11:00 PM Wed)',
  bank_id text not null default 'ACB',
  bank_account_no text not null default '35187249',
  bank_account_name text not null default 'TA QUOC DUNG',
  updated_at timestamptz not null default now()
);

-- 2C. PROMOTIONS (Khuyáº¿n mÃ£i / Voucher linh hoáº¡t do Admin quáº£n lÃ½)
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title_vi text not null,
  title_en text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed_vnd', 'bonus_session')),
  discount_value integer not null,
  valid_until date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. PAYMENTS (Thanh toÃ¡n VietQR & Duyá»‡t cá»™ng buá»•i)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.packages(id),
  amount_vnd integer not null,
  transfer_code text unique not null,             -- VD: FATANGO FT0018 GOI8
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. CLASSES (Lá»›p há»c & Wednesday Practilonga)
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  title_vi text not null,
  title_en text not null,
  level text not null check (level in ('beginner', 'improver', 'intermediate', 'all_levels')),
  class_type text not null default 'class' check (class_type in ('class', 'practilonga', 'milonga', 'workshop')),
  teacher_id uuid references public.profiles(id),
  teacher_name text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  location text not null default 'Fa TANGO Studio',
  max_leaders integer not null default 12,
  max_followers integer not null default 12,
  credit_cost integer not null default 1,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

-- 5. ENROLLMENTS (ÄÄƒng kÃ½ lá»›p cÃ³ cÃ¢n báº±ng Leader / Follower & Waitlist)
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  dance_role text not null check (dance_role in ('leader', 'follower')),
  partner_name text,
  status text not null default 'confirmed' check (status in ('confirmed', 'waitlist', 'cancelled')),
  created_at timestamptz not null default now(),
  unique(class_id, user_id)
);

-- 6. ATTENDANCE (Äiá»ƒm danh báº±ng QR hoáº·c thá»§ cÃ´ng)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references public.profiles(id),
  method text not null default 'qr' check (method in ('qr', 'manual')),
  unique(class_id, user_id)
);

-- 7. CLASS RECAPS (Ã”n bÃ i sau buá»•i há»c: ghi chÃº + link video ngáº¯n)
create table if not exists public.class_recaps (
  id uuid primary key default gen_random_uuid(),
  class_id uuid unique not null references public.classes(id) on delete cascade,
  summary_vi text not null,
  summary_en text not null,
  key_points_vi text[] not null default '{}',
  key_points_en text[] not null default '{}',
  video_url text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 8. STUDENT FEEDBACKS (Há»c viÃªn Ä‘Ã¡nh giÃ¡ lá»›p sau buá»•i há»c)
create table if not exists public.student_feedbacks (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  pace_level text not null default 'just_right' check (pace_level in ('too_slow', 'just_right', 'too_fast')),
  comment text,
  created_at timestamptz not null default now(),
  unique(class_id, user_id)
);

-- 9. TEACHER EVALUATIONS (GiÃ¡o viÃªn cháº¥m 5 ká»¹ nÄƒng Tango cho há»c viÃªn)
create table if not exists public.teacher_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid references public.profiles(id),
  teacher_name text not null,
  posture integer not null check (posture between 1 and 10),
  embrace integer not null check (embrace between 1 and 10),
  walk integer not null check (walk between 1 and 10),
  musicality integer not null check (musicality between 1 and 10),
  connection integer not null check (connection between 1 and 10),
  note_vi text,
  note_en text,
  created_at timestamptz not null default now()
);

-- 10. CARE LOGS (Nháº­t kÃ½ chÄƒm sÃ³c: nháº¯c sáº¯p háº¿t buá»•i, há»i thÄƒm váº¯ng máº·t, sinh nháº­t)
create table if not exists public.care_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  care_type text not null check (care_type in ('low_credit', 'absent', 'birthday', 'milestone')),
  sent_by uuid references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) CÆ  Báº¢N
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.packages enable row level security;
alter table public.payments enable row level security;
alter table public.classes enable row level security;
alter table public.enrollments enable row level security;
alter table public.attendance enable row level security;
alter table public.class_recaps enable row level security;
alter table public.student_feedbacks enable row level security;
alter table public.teacher_evaluations enable row level security;
alter table public.care_logs enable row level security;

-- VÃ­ dá»¥ policy Ä‘á»c cÃ´ng khai cho lá»‹ch lá»›p & gÃ³i táº­p


-- (Chi tiáº¿t policy phÃ¢n quyá»n Student / Teacher / Admin sáº½ kÃ­ch hoáº¡t khi ná»‘i Supabase á»Ÿ BÆ°á»›c 5)

alter table public.user_passes enable row level security;
alter table public.promotions enable row level security;
alter table public.studio_settings enable row level security;
drop policy if exists "Public read active packages" on public.packages;
create policy "Public read active packages" on public.packages for select using (is_active = true);
drop policy if exists "Public read scheduled classes" on public.classes;
create policy "Public read scheduled classes" on public.classes for select using (true);
drop policy if exists "Public read active promotions" on public.promotions;
create policy "Public read active promotions" on public.promotions for select using (is_active = true);
drop policy if exists "Public read studio settings" on public.studio_settings;
create policy "Public read studio settings" on public.studio_settings for select using (true);

-- ============================================================================
-- Fa TANGO â€” Wednesday Practilonga (CECI)
-- Seed Data SQL â€” Cháº¡y ngay sau supabase_schema.sql trong Supabase SQL Editor
-- ============================================================================

-- 1. Cáº¥u hÃ¬nh Studio & TÃ i khoáº£n VietQR chÃ­nh thá»©c (ACB 35187249 - TA QUOC DUNG)
insert into public.studio_settings (
  id, studio_name, venue_name, venue_address, bank_id, bank_account_no, bank_account_name
) values (
  1,
  'Fa TANGO â€” Wednesday Practilonga',
  'CECI Dance Studio',
  'CECI Â· 8:00â€“11:00 PM Every Wednesday',
  'ACB',
  '35187249',
  'TA QUOC DUNG'
) on conflict (id) do update set
  bank_id = excluded.bank_id,
  bank_account_no = excluded.bank_account_no,
  bank_account_name = excluded.bank_account_name;

-- 2. 7 GÃ³i giÃ¡ chÃ­nh thá»©c (neo táº¡i 130,000Ä‘ Walk-In)
insert into public.packages (
  code, category, name_vi, name_en, credits, duration_days, price_vnd, effective_rate_vnd,
  savings_percent, validity_vi, validity_en, best_for_vi, best_for_en,
  freeze_days_allowed, one_time_only, badge_vi, badge_en, is_popular, is_active, sort_order
) values
  ('FIRST80', 'first_time', 'VÃ© Tráº£i Nghiá»‡m Láº§n Äáº§u', 'First-Time Pass', 1, 30, 80000, 80000, 38.5,
   'Chá»‰ Ã¡p dá»¥ng cho láº§n Ä‘áº§u tiÃªn (1 láº§n/ngÆ°á»i)', 'First visit only (1x per person)',
   'NgÆ°á»i má»›i & dancer tá»« CLB khÃ¡c láº§n Ä‘áº§u Ä‘áº¿n CECI', 'Newcomers & cross-club dancers trying CECI',
   0, true, 'Æ¯u Ä‘Ã£i láº§n Ä‘áº§u -38.5%', 'First Visit -38.5%', false, true, 1),
  ('WALKIN', 'single', 'VÃ© Láº» Walk-In', 'Walk-In Pass', 1, 7, 130000, 130000, 0,
   '1 buá»•i láº» (20:00 â€“ 23:00 Thá»© TÆ°)', 'Single entry (8:00 â€“ 11:00 PM Wed)',
   'KhÃ¡ch ghÃ© thÄƒm hoáº·c Ä‘i nháº£y khÃ´ng thÆ°á»ng xuyÃªn', 'Occasional drop-ins & visitors',
   0, false, null, null, false, true, 2),
  ('PACK10', 'session_pack', 'GÃ³i 10 Buá»•i', '10-Session Pass', 10, 90, 1050000, 105000, 19.2,
   'Háº¡n dÃ¹ng 3 thÃ¡ng (~13 tá»‘i Thá»© TÆ°)', 'Valid for 3 months (~13 Weds)',
   'Há»c viÃªn Ä‘i Ä‘á»u ~3 buá»•i/thÃ¡ng', 'Regulars attending ~3 times a month',
   0, false, null, null, false, true, 3),
  ('PACK15', 'session_pack', 'GÃ³i 15 Buá»•i', '15-Session Pass', 15, 180, 1500000, 100000, 23.1,
   'Háº¡n dÃ¹ng 6 thÃ¡ng (~26 tá»‘i Thá»© TÆ°)', 'Valid for 6 months (~26 Weds)',
   'NgÆ°á»i báº­n rá»™n cáº§n thá»i háº¡n linh hoáº¡t 6 thÃ¡ng', 'Busy dancers wanting a 6-month buffer',
   0, false, 'Linh hoáº¡t nháº¥t', 'Most Flexible', false, true, 4),
  ('PACK20', 'session_pack', 'GÃ³i 20 Buá»•i', '20-Session Pass', 20, 240, 1900000, 95000, 26.9,
   'Háº¡n dÃ¹ng 8 thÃ¡ng (~35 tá»‘i Thá»© TÆ°)', 'Valid for 8 months (~35 Weds)',
   'Dancer Ä‘i Ä‘á»u & expats hay Ä‘i cÃ´ng tÃ¡c/du lá»‹ch', 'Frequent movers & expats who travel',
   0, false, null, null, false, true, 5),
  ('UNL3M', 'unlimited', 'GÃ³i KhÃ´ng Giá»›i Háº¡n 3 ThÃ¡ng', 'Three-Month Pass (Unlimited)', null, 90, 1150000, 88500, 32.0,
   'KhÃ´ng giá»›i háº¡n tá»‘i Thá»© TÆ° trong 3 thÃ¡ng', '3 months unlimited Wednesdays',
   'Äi nháº£y hÃ ng tuáº§n (hÃ²a vá»‘n ngay tá»« buá»•i thá»© 9)', 'Dedicated weekly dancers (breaks even at 9 visits)',
   0, false, 'Phá»• biáº¿n nháº¥t', 'Most Popular', true, true, 6),
  ('UNL6M', 'unlimited', 'GÃ³i KhÃ´ng Giá»›i Háº¡n 6 ThÃ¡ng', 'Six-Month Pass (Unlimited)', null, 180, 2150000, 82700, 36.4,
   'KhÃ´ng giá»›i háº¡n 6 thÃ¡ng + 1 láº§n báº£o lÆ°u 2 tuáº§n miá»…n phÃ­', '6 months unlimited Wednesdays + 1 free 2-week freeze',
   'ThÃ nh viÃªn nÃ²ng cá»‘t (hÃ²a vá»‘n tá»« buá»•i thá»© 17)', 'Core hub members (breaks even at 17 visits)',
   14, false, 'Tiáº¿t kiá»‡m nháº¥t Â· 82.7k/buá»•i', 'Best Value Â· 82.7k/night', false, true, 7)
on conflict (code) do nothing;

-- 3. Khuyáº¿n mÃ£i máº«u
insert into public.promotions (code, title_vi, title_en, discount_type, discount_value, valid_until, is_active)
values
  ('TANGOBDAY', 'QuÃ  Sinh Nháº­t â€” Táº·ng 1 tá»‘i Wednesday Practilonga miá»…n phÃ­', 'Birthday Gift â€” 1 Free Wednesday Practilonga Entry', 'bonus_session', 1, '2027-12-31', true),
  ('BRINGFRIEND', 'Äi cÃ¹ng báº¡n má»›i â€” Giáº£m ngay 50,000Ä‘ khi mua gÃ³i tá»« 10 buá»•i', 'Bring a Friend â€” 50,000 VND off any 10+ Session Pass', 'fixed_vnd', 50000, '2027-06-30', true)
on conflict (code) do nothing;

