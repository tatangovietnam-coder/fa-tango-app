-- ============================================================================
-- Fa TANGO — Wednesday Practilonga App
-- Supabase PostgreSQL Schema (v1.0 — Core + Student Care)
-- Free Tier Optimized (200–500 students, Bilingual VI/EN)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES (Học viên, Giáo viên, Quản trị viên)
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

-- 2. PACKAGES (Gói buổi học / Thẻ tập — Admin thêm/sửa linh hoạt không cần sửa code)
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,                      -- VD: FIRST80, WALKIN, PACK10, PACK15, PACK20, UNL3M, UNL6M
  category text not null check (category in ('single', 'first_time', 'session_pack', 'unlimited')),
  name_vi text not null,
  name_en text not null,
  credits integer,                                -- NULL = Không giới hạn (Unlimited Wednesdays)
  duration_days integer not null default 90,
  price_vnd integer not null,
  effective_rate_vnd integer not null,
  savings_percent numeric(5,2) default 0,
  validity_vi text not null,
  validity_en text not null,
  best_for_vi text not null,
  best_for_en text not null,
  freeze_days_allowed integer not null default 0, -- VD: 14 ngày cho gói 6-Month Unlimited
  one_time_only boolean not null default false,   -- TRUE cho First-Time Pass (80k)
  badge_vi text,
  badge_en text,
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2B. USER PASSES (Kích hoạt hạn dùng từ buổi quét QR đầu tiên + Bảo lưu Freeze)
create table if not exists public.user_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.packages(id),
  remaining_credits integer,                      -- NULL nếu là gói Unlimited
  duration_days integer not null default 90,
  starts_at date,                                 -- NULL khi chưa check-in buổi đầu tiên
  expires_at date,                                -- Tự tính = first_checkin_date + duration_days
  freeze_days_allowed integer not null default 0,
  freeze_used boolean not null default false,
  freeze_start date,
  freeze_end date,
  status text not null default 'pending_activation'
    check (status in ('pending_activation', 'active', 'frozen', 'expired', 'exhausted')),
  created_at timestamptz not null default now()
);

-- 2D. STUDIO SETTINGS (Admin tự sửa STK VietQR, địa điểm CECI không cần sửa code)
create table if not exists public.studio_settings (
  id integer primary key default 1 check (id = 1),
  studio_name text not null default 'Fa TANGO — Wednesday Practilonga',
  venue_name text not null default 'CECI Dance Studio',
  venue_address text not null default 'CECI · Ho Chi Minh City (8:00–11:00 PM Wed)',
  bank_id text not null default 'ACB',
  bank_account_no text not null default '35187249',
  bank_account_name text not null default 'TA QUOC DUNG',
  updated_at timestamptz not null default now()
);

-- 2C. PROMOTIONS (Khuyến mãi / Voucher linh hoạt do Admin quản lý)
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

-- 3. PAYMENTS (Thanh toán VietQR & Duyệt cộng buổi)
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

-- 4. CLASSES (Lớp học & Wednesday Practilonga)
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

-- 5. ENROLLMENTS (Đăng ký lớp có cân bằng Leader / Follower & Waitlist)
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

-- 6. ATTENDANCE (Điểm danh bằng QR hoặc thủ công)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references public.profiles(id),
  method text not null default 'qr' check (method in ('qr', 'manual')),
  unique(class_id, user_id)
);

-- 7. CLASS RECAPS (Ôn bài sau buổi học: ghi chú + link video ngắn)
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

-- 8. STUDENT FEEDBACKS (Học viên đánh giá lớp sau buổi học)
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

-- 9. TEACHER EVALUATIONS (Giáo viên chấm 5 kỹ năng Tango cho học viên)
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

-- 10. CARE LOGS (Nhật ký chăm sóc: nhắc sắp hết buổi, hỏi thăm vắng mặt, sinh nhật)
create table if not exists public.care_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  care_type text not null check (care_type in ('low_credit', 'absent', 'birthday', 'milestone')),
  sent_by uuid references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) CƠ BẢN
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

-- Ví dụ policy đọc công khai cho lịch lớp & gói tập
create policy "Public read active packages" on public.packages for select using (is_active = true);
create policy "Public read scheduled classes" on public.classes for select using (true);
-- (Chi tiết policy phân quyền Student / Teacher / Admin sẽ kích hoạt khi nối Supabase ở Bước 5)
