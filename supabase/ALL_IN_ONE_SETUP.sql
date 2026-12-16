-- ============================================================================
-- Ta.Tango — Wednesday Practilonga App
-- Supabase PostgreSQL Schema (v1.0 — Core + Student Care)
-- Free Tier Optimized (200–500 students, Bilingual VI/EN)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES (Học viên, Giáo viên, Quản trị viên)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  student_code text unique not null,              -- VD: TT-0018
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
  studio_name text not null default 'Ta.Tango — Wednesday Practilonga',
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
  transfer_code text unique not null,             -- VD: TATANGO TT0018 GOI8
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
  location text not null default 'Ta.Tango Studio',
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
-- Continue with seed_data.sql and upgrade_tatango.sql before use.

-- ============================================================================
-- Ta.Tango — Wednesday Practilonga (CECI)
-- Seed Data SQL — Chạy ngay sau supabase_schema.sql trong Supabase SQL Editor
-- ============================================================================

-- 1. Cấu hình Studio & Tài khoản VietQR chính thức (ACB 35187249 - TA QUOC DUNG)
insert into public.studio_settings (
  id, studio_name, venue_name, venue_address, bank_id, bank_account_no, bank_account_name
) values (
  1,
  'Ta.Tango — Wednesday Practilonga',
  'CECI Dance Studio',
  'CECI · 8:00–11:00 PM Every Wednesday',
  'ACB',
  '35187249',
  'TA QUOC DUNG'
) on conflict (id) do nothing;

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

-- Ta.Tango | Upgrade the original project in place. Preserve existing records.
begin;
create table if not exists public.tt_staff_invites(
 email text primary key, role text not null check(role in ('teacher','admin'))
);
alter table public.tt_staff_invites enable row level security;
revoke all on public.tt_staff_invites from public, anon, authenticated;
alter table public.payments
 add column if not exists promo_code text,
 add column if not exists bonus integer not null default 0,
 add column if not exists bank_ref_code text unique,
 add column if not exists provider_id text unique,
 add column if not exists verification_mode text default 'pending',
 add column if not exists account_no text,
 add column if not exists bank_id text,
 add column if not exists account_name text;
alter table public.user_passes
 add column if not exists payment_id uuid unique references public.payments(id),
 add column if not exists total_credits integer;
alter table public.attendance add column if not exists pass_id uuid references public.user_passes(id);
create index if not exists tt_pass_user on public.user_passes(user_id);
create index if not exists tt_payment_user on public.payments(user_id);
create index if not exists tt_att_user on public.attendance(user_id);
alter table public.user_passes enable row level security;
alter table public.promotions enable row level security;
alter table public.studio_settings enable row level security;
revoke all on public.profiles,public.user_passes,public.payments,public.attendance,
 public.enrollments,public.class_recaps,public.student_feedbacks,public.teacher_evaluations,
 public.care_logs,public.packages,public.promotions,public.studio_settings,public.classes from public,anon,authenticated;
grant select on public.packages,public.promotions,public.studio_settings,public.classes to anon,authenticated;
drop policy if exists "tt_active_promos" on public.promotions;
create policy "tt_active_promos" on public.promotions for select using (is_active and valid_until >= (now() at time zone 'Asia/Ho_Chi_Minh')::date);
drop policy if exists "tt_venue" on public.studio_settings;
create policy "tt_venue" on public.studio_settings for select using(true);
update public.studio_settings set studio_name='Ta.Tango — Wednesday Practilonga' where id=1;
alter table public.studio_settings alter column studio_name set default 'Ta.Tango — Wednesday Practilonga';
alter table public.classes alter column location set default 'Ta.Tango Studio';

-- Each Wednesday has its own class id. Never create another event for an existing Wednesday.
create or replace function public.tt_schedule() returns void language sql security definer set search_path='' as $$
 insert into public.classes (title_vi,title_en,level,class_type,teacher_name,start_time,end_time,location,max_leaders,max_followers)
 select 'Wednesday Practilonga','Wednesday Practilonga','all_levels','practilonga','Ta.Tango',d,d+interval '3 hours',s.venue_name,16,16
 from (select ( (now() at time zone 'Asia/Ho_Chi_Minh')::date + n + time '20:00') at time zone 'Asia/Ho_Chi_Minh' d from generate_series(0,364) n) dates
 cross join public.studio_settings s
 where extract(isodow from d at time zone 'Asia/Ho_Chi_Minh')=3
 and not exists (select from public.classes c where c.class_type='practilonga'
 and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=(d at time zone 'Asia/Ho_Chi_Minh')::date);
$$;
select public.tt_schedule();

-- Lazy provisioning also covers accounts created before this migration.
create or replace function public.tt_state() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 me profiles; meta jsonb; mail text; confirmed boolean; staff_role text; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select raw_user_meta_data,email,email_confirmed_at is not null into strict meta,mail,confirmed from auth.users where id=auth.uid();
 select * into me from profiles where id=auth.uid();
 if not found then
   if coalesce(length(trim(meta->>'full_name')),0) not between 2 and 120
     or coalesce(regexp_replace(meta->>'phone','[ .-]','','g'),'') !~ '^\+?[0-9]{9,15}$'
     or coalesce((meta->>'birthday')::date,today) not between date '1900-01-01' and today-1
   then raise exception 'INVALID_PROFILE'; end if;
   insert into profiles(id,student_code,full_name,phone,birthday,role)
   values (auth.uid(),'TT-'||upper(left(replace(gen_random_uuid()::text,'-',''),10)),trim(meta->>'full_name'),regexp_replace(meta->>'phone','[ .-]','','g'),(meta->>'birthday')::date,'student')
   on conflict(id) do nothing;
   select * into strict me from profiles where id=auth.uid();
 end if;
 if confirmed then
   delete from tt_staff_invites where email=lower(mail) returning role into staff_role;
   if found then update profiles set role=staff_role where id=me.id returning * into me; end if;
 end if;
 return jsonb_build_object(
   'currentUser',to_jsonb(me)||jsonb_build_object('email',mail),
   'members',(select jsonb_agg(case when me.role='admin' then (to_jsonb(p)-'qr_token')||jsonb_build_object('email',u.email)
    else jsonb_build_object('id',p.id,'full_name',p.full_name,'student_code',p.student_code) end order by p.created_at desc)
    from profiles p join auth.users u on u.id=p.id where p.role='student' and me.role in ('teacher','admin')),
   'packages',(select jsonb_agg(p order by sort_order) from packages p where is_active or me.role='admin'),
   'promotions',(select jsonb_agg(p order by created_at,code) from promotions p where is_active and valid_until>=today),
   'studioSettings',(select to_jsonb(s) from studio_settings s where id=1),
   'passes',(select jsonb_agg(to_jsonb(u)||jsonb_build_object('name_vi',p.name_vi,'name_en',p.name_en,'package_code',p.code,
    'category',p.category,'total_credits',coalesce(u.total_credits,p.credits),
    'status',case when u.remaining_credits=0 or u.status='exhausted' then 'exhausted'
    when u.expires_at<today then 'expired' when u.status='frozen' and u.freeze_end<=today then 'active' else u.status end)
    order by u.starts_at nulls last,u.created_at)
    from user_passes u join packages p on p.id=u.package_id where u.user_id=me.id or me.role='admin'),
   'payments',(select jsonb_agg(to_jsonb(o)||jsonb_build_object('student_code',s.student_code,'student_name',s.full_name,
    'package_code',p.code,'package_name_vi',p.name_vi,'package_name_en',p.name_en,'reviewer',a.full_name) order by o.created_at desc)
    from payments o join packages p on p.id=o.package_id join profiles s on s.id=o.user_id left join profiles a on a.id=o.approved_by
    where o.user_id=me.id or me.role='admin'),
   'attendanceLogs',(select jsonb_agg(to_jsonb(l)||jsonb_build_object('class_title_vi',c.title_vi,'class_title_en',c.title_en,
    'student_code',s.student_code,'student_name',s.full_name,'teacher',t.full_name,'note_vi',p.name_vi,'note_en',p.name_en) order by l.checked_in_at desc)
    from attendance l join classes c on c.id=l.class_id join profiles s on s.id=l.user_id left join profiles t on t.id=l.checked_in_by
    left join user_passes u on u.id=l.pass_id left join packages p on p.id=u.package_id
    where l.user_id=me.id or me.role='admin' or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id))),
   'classes',(select jsonb_agg(to_jsonb(c)||jsonb_build_object(
    'enrolled_leaders',(select count(*) from enrollments where class_id=c.id and dance_role='leader' and status='confirmed'),
    'enrolled_followers',(select count(*) from enrollments where class_id=c.id and dance_role='follower' and status='confirmed')) order by start_time)
    from classes c where status='scheduled' and (end_time at time zone 'Asia/Ho_Chi_Minh')::date >=today and start_time<now()+interval '60 days'
     and (me.role<>'teacher' or teacher_id is null or teacher_id=me.id)),
   'enrollments',(select jsonb_agg(e) from enrollments e where user_id=me.id and status<>'cancelled'),
   'evaluations',(select jsonb_agg(to_jsonb(e)||jsonb_build_object('date',created_at::date) order by created_at desc) from teacher_evaluations e where user_id=me.id),
   'classRecaps',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('date',r.created_at::date,'class_title_vi',c.title_vi,'class_title_en',c.title_en,'teacher_name',c.teacher_name) order by r.created_at desc)
    from class_recaps r join classes c on c.id=r.class_id where me.role<>'student' or exists(select from attendance where user_id=me.id and class_id=c.id)),
   'studentFeedbacks',(select jsonb_agg(f) from student_feedbacks f where user_id=me.id)
 );
end $$;

create or replace function public.tt_order(plan uuid, voucher text default '') returns uuid
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 m profiles; p packages; v promotions; s studio_settings; due integer; extra integer:=0; result uuid;
 today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select * into strict m from profiles where id=auth.uid() and role='student' for update;
 select * into strict p from packages where id=plan and is_active;
 select * into strict s from studio_settings where id=1;
 if (p.one_time_only or p.category='first_time') and
 (exists(select from user_passes where user_id=m.id) or exists(select from attendance where user_id=m.id))
 then raise exception 'FIRST_ONLY'; end if;
 due:=p.price_vnd;
 if coalesce(trim(voucher),'')<>'' then
  select * into v from promotions where code=upper(trim(voucher)) and is_active and valid_until>=today;
  if not found or v.discount_value<=0 or (v.code='BRINGFRIEND' and not (p.category='unlimited' or (p.category='session_pack' and coalesce(p.credits,0)>=10)))
   or (v.code='TANGOBDAY' and (m.birthday is null or extract(month from m.birthday)<>extract(month from today)
     or exists(select from payments where user_id=m.id and promo_code=v.code and status='approved' and extract(year from created_at at time zone 'Asia/Ho_Chi_Minh')=extract(year from today))))
   then raise exception 'BAD_PROMO'; end if;
  case v.discount_type
   when 'fixed_vnd' then due:=due-v.discount_value;
   when 'percent' then due:=due-round(due::numeric*v.discount_value/100);
   when 'bonus_session' then
    if p.credits is null then raise exception 'BAD_PROMO'; end if;
    extra:=v.discount_value;
  end case;
 end if;
 if due<=0 then raise exception 'BAD_PROMO'; end if;
 select id into result from payments where user_id=m.id and package_id=p.id and status='pending'
 and promo_code is not distinct from v.code and amount_vnd=due and account_no=s.bank_account_no and bank_id=s.bank_id;
 if found then return result; end if;
 if exists(select from payments where user_id=m.id and status='pending' and
  (package_id=p.id or (promo_code='TANGOBDAY' and v.code='TANGOBDAY') or p.one_time_only or package_id in (select id from packages where one_time_only)))
 then raise exception 'OPEN_ORDER'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,promo_code,bonus,bank_id,account_no,account_name)
 values(m.id,p.id,due,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),v.code,extra,s.bank_id,s.bank_account_no,s.bank_account_name)
 returning id into result;
 return result;
end $$;

-- Called only inside trusted functions. One transaction locks the order and issues its pass.
create or replace function public.tt_issue(order_id uuid, reference text, provider text, reviewer uuid) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o payments; p packages;
begin
 select * into strict o from payments where id=order_id for update;
 if o.status='approved' and (o.provider_id=provider or o.bank_ref_code=reference) then return; end if;
 if o.status<>'pending' or coalesce(length(reference),0) not between 3 and 160 then raise exception 'INVALID_PAYMENT'; end if;
 select * into strict p from packages where id=o.package_id;
 perform 1 from profiles where id=o.user_id for update;
 if (p.one_time_only or p.category='first_time') and exists(select from user_passes where user_id=o.user_id) then raise exception 'FIRST_ONLY'; end if;
 update payments set status='approved',bank_ref_code=reference,provider_id=provider,approved_at=now(),approved_by=reviewer,
 verification_mode=case when provider is null then 'manual_verified' else 'auto_verified' end where id=o.id;
 insert into user_passes(user_id,package_id,payment_id,total_credits,remaining_credits,duration_days,freeze_days_allowed)
 values(o.user_id,p.id,o.id,p.credits+o.bonus,p.credits+o.bonus,p.duration_days,p.freeze_days_allowed);
end $$;

create or replace function public.tt_bank(code_in text, amount integer, account text, bank text, event_id text, reference text)
 returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare oid uuid;
begin
 select id into strict oid from payments where transfer_code=code_in and amount_vnd=amount and amount>0
  and account_no=account and upper(bank_id)=upper(bank) and length(trim(event_id))>0;
 perform tt_issue(oid,upper(trim(reference)),event_id,null);
end $$;

create or replace function public.tt_review(order_id uuid, accept boolean, reference text) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 if accept then perform tt_issue(order_id,upper(trim(reference)),null,auth.uid());
 else
  update payments set status='rejected',approved_by=auth.uid(),approved_at=now() where id=order_id and status='pending';
  if not found then raise exception 'INVALID_PAYMENT'; end if;
 end if;
end $$;

create or replace function public.tt_checkin(token text, session_id uuid, via text) returns text
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 m profiles; c classes; u user_passes; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 if not exists(select from profiles where id=auth.uid() and role in ('teacher','admin')) then raise exception 'FORBIDDEN'; end if;
 select * into c from classes where id=session_id and status='scheduled' and credit_cost>0
 and (start_time at time zone 'Asia/Ho_Chi_Minh')::date=today and (teacher_id is null or teacher_id=auth.uid() or exists(select from profiles where id=auth.uid() and role='admin'));
 if not found then raise exception 'WRONG_SESSION'; end if;
 select * into m from profiles where role='student' and ((via='qr' and qr_token=trim(token)) or (via='manual' and student_code=upper(trim(token)))) for update;
 if not found then raise exception 'UNKNOWN_STUDENT'; end if;
 if exists(select from attendance where class_id=c.id and user_id=m.id) then raise exception 'DUPLICATE_SCAN'; end if;
 select up.* into u from user_passes up join packages p on p.id=up.package_id
 where up.user_id=m.id and (up.status in ('pending_activation','active') or (up.status='frozen' and up.freeze_end<=today))
 and (up.expires_at is null or up.expires_at>=today)
 and (up.remaining_credits>=c.credit_cost or (up.remaining_credits is null and c.class_type='practilonga' and extract(isodow from today)=3))
 order by up.starts_at is null,up.remaining_credits is not null,up.expires_at,up.created_at limit 1 for update of up;
 if not found then raise exception 'NO_PASS'; end if;
 update user_passes set starts_at=coalesce(starts_at,today),expires_at=coalesce(expires_at,today+duration_days-1),
  remaining_credits=remaining_credits-c.credit_cost,status=case when remaining_credits=c.credit_cost then 'exhausted' else 'active' end where id=u.id;
 insert into attendance(user_id,class_id,checked_in_by,method,pass_id) values(m.id,c.id,auth.uid(),via,u.id);
 update profiles set last_attended_at=now(),total_attended=total_attended+1 where id=m.id;
 return m.full_name;
end $$;

create or replace function public.tt_update(action text, item jsonb) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 me profiles; c classes; side text:=item->>'danceRole'; capacity integer; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select * into strict me from profiles where id=auth.uid();
 if me.role='admin' and action not in ('recap','evaluate') then
  case action
   when 'settings' then
    if item->>'bankAccountNo' !~ '^[0-9]{5,24}$' or item->>'bankId' !~ '^[a-zA-Z0-9]{2,16}$' or trim(item->>'bankAccountName')='' then raise exception 'INVALID_ACCOUNT'; end if;
    update studio_settings set bank_account_no=item->>'bankAccountNo',bank_id=upper(item->>'bankId'),bank_account_name=item->>'bankAccountName',
     venue_name=item->>'venueName',venue_address=item->>'venueAddress',updated_at=now() where id=1;
   when 'toggle' then update packages set is_active=not is_active where id=(item->>'id')::uuid;
   when 'package' then
    if (item->>'priceVnd')::integer<1 or (item->>'category'<>'unlimited' and coalesce((item->>'credits')::integer,0)<1) then raise exception 'INVALID_PACKAGE'; end if;
    insert into packages(code,category,name_vi,name_en,credits,duration_days,price_vnd,effective_rate_vnd,validity_vi,validity_en,best_for_vi,best_for_en,sort_order,one_time_only)
    values('NEW'||upper(left(gen_random_uuid()::text,8)),item->>'category',item->>'nameVi',item->>'nameEn',
     (item->>'credits')::integer,90,(item->>'priceVnd')::integer,(item->>'effectiveRateVnd')::integer,item->>'validityVi',item->>'validityEn',
     item->>'bestForVi',item->>'bestForEn',(select coalesce(max(sort_order),0)+1 from packages),item->>'category'='first_time');
   when 'promo' then
    if (item->>'discountValue')::integer<=0 or (item->>'validUntil')::date<today then raise exception 'BAD_PROMO'; end if;
    insert into promotions(code,title_vi,title_en,discount_type,discount_value,valid_until)
    values(upper(trim(item->>'code')),item->>'titleVi',item->>'titleEn','fixed_vnd',(item->>'discountValue')::integer,(item->>'validUntil')::date);
   else raise exception 'FORBIDDEN';
  end case;
 elsif me.role in ('admin','teacher') then
  case action
   when 'evaluate' then
    insert into teacher_evaluations(user_id,teacher_id,teacher_name,posture,embrace,walk,musicality,connection,note_vi,note_en)
    values((item->>'userId')::uuid,me.id,me.full_name,(item->>'posture')::integer,(item->>'embrace')::integer,(item->>'walk')::integer,
     (item->>'musicality')::integer,(item->>'connection')::integer,item->>'noteVi',item->>'noteEn');
   when 'recap' then
    select * into strict c from classes where id=(item->>'classId')::uuid and (teacher_id is null or teacher_id=me.id or me.role='admin');
    if coalesce(item->>'videoUrl','')<>'' and item->>'videoUrl' !~ '^https://' then raise exception 'INVALID_URL'; end if;
    insert into class_recaps(class_id,created_by,summary_vi,summary_en,key_points_vi,key_points_en,video_url)
    values(c.id,me.id,item->>'summaryVi',item->>'summaryEn',array(select jsonb_array_elements_text(item->'keyPointsVi')),
     array(select jsonb_array_elements_text(item->'keyPointsEn')),item->>'videoUrl')
    on conflict(class_id) do update set summary_vi=excluded.summary_vi,summary_en=excluded.summary_en,key_points_vi=excluded.key_points_vi,
     key_points_en=excluded.key_points_en,video_url=excluded.video_url,created_by=me.id;
   else raise exception 'FORBIDDEN';
  end case;
 else
  case action
   when 'freeze' then
    update user_passes set freeze_used=true,status='frozen',freeze_start=today,freeze_end=today+freeze_days_allowed,expires_at=expires_at+freeze_days_allowed
    where id=(item->>'id')::uuid and user_id=me.id and status='active' and expires_at>=today and not freeze_used and freeze_days_allowed>0;
    if not found then raise exception 'NO_PASS'; end if;
   when 'book' then
    select * into strict c from classes where id=(item->>'classId')::uuid and status='scheduled' and end_time>now() for update;
    capacity:=case when side='leader' then c.max_leaders else c.max_followers end;
    insert into enrollments(class_id,user_id,dance_role,partner_name,status)
    values(c.id,me.id,side,item->>'partnerName',case when (select count(*) from enrollments where class_id=c.id and dance_role=side and status='confirmed')>=capacity then 'waitlist' else 'confirmed' end);
   when 'cancel' then delete from enrollments where user_id=me.id and class_id=(item->>'classId')::uuid;
   when 'feedback' then
    if not exists(select from attendance where user_id=me.id and class_id=(item->>'classId')::uuid) then raise exception 'FORBIDDEN'; end if;
    insert into student_feedbacks(class_id,user_id,rating,pace_level,comment)
    values((item->>'classId')::uuid,me.id,(item->>'rating')::integer,item->>'pace',item->>'comment')
    on conflict(class_id,user_id) do update set rating=excluded.rating,pace_level=excluded.pace_level,comment=excluded.comment;
   else raise exception 'FORBIDDEN';
  end case;
 end if;
end $$;

revoke execute on function public.tt_schedule(),public.tt_issue(uuid,text,text,uuid),public.tt_bank(text,integer,text,text,text,text),
 public.tt_state(),public.tt_order(uuid,text),public.tt_review(uuid,boolean,text),public.tt_checkin(text,uuid,text),public.tt_update(text,jsonb)
 from public,anon,authenticated;
grant execute on function public.tt_state(),public.tt_order(uuid,text),public.tt_review(uuid,boolean,text),public.tt_checkin(text,uuid,text),public.tt_update(text,jsonb) to authenticated;
grant execute on function public.tt_bank(text,integer,text,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;

-- Ta.Tango: day/month profiles, immutable order terms and admin catalog.
begin;
alter table public.profiles add column if not exists birth_md text
 check (birth_md ~ '^[0-9]{2}-[0-9]{2}$' and to_char(('2000-'||birth_md)::date,'MM-DD')=birth_md);
update public.profiles set birth_md=to_char(birthday,'MM-DD') where birth_md is null and birthday is not null;

alter table public.payments add column if not exists plan_snapshot jsonb;
update public.payments o set plan_snapshot=to_jsonb(p) from public.packages p
 where p.id=o.package_id and o.plan_snapshot is null;
alter table public.payments alter column plan_snapshot set not null;

-- The registration endpoint sends a keyed hash of the address, never the password.
create table if not exists public.tt_signup_limits (
 key_hash text primary key, started_at timestamptz not null, attempts int not null
);
alter table public.tt_signup_limits enable row level security;
revoke all on public.tt_signup_limits from public,anon,authenticated;
create or replace function public.tt_signup_slot(bucket text) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if bucket is null or length(bucket)<>64 then return false; end if;
 delete from public.tt_signup_limits where started_at < now()-interval '1 day';
 insert into public.tt_signup_limits as l values(bucket,now(),1)
 on conflict (key_hash) do update set
  attempts=case when l.started_at<now()-interval '10 minutes' then 1 else l.attempts+1 end,
  started_at=case when l.started_at<now()-interval '10 minutes' then now() else l.started_at end
 returning attempts into n;
 return n<=30;
end $$;
revoke execute on function public.tt_signup_slot(text) from public,anon,authenticated;
grant execute on function public.tt_signup_slot(text) to service_role;

-- Lazy provisioning also covers accounts created before this migration.
create or replace function public.tt_state() returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 me profiles; meta jsonb; mail text; md text; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select raw_user_meta_data,email into strict meta,mail from auth.users where id=auth.uid();
 select * into me from profiles where id=auth.uid();
 if not found then
   md:=right(meta->>'birthday',5);
   if coalesce(length(trim(meta->>'full_name')),0) not between 2 and 120
     or coalesce(regexp_replace(meta->>'phone','[ .-]','','g'),'') !~ '^\+?[0-9]{9,15}$'
     or coalesce(md,'') !~ '^[0-9]{2}-[0-9]{2}$' or to_char(('2000-'||md)::date,'MM-DD')<>md
   then raise exception 'INVALID_PROFILE'; end if;
   insert into profiles(id,student_code,full_name,phone,birth_md,role)
   values (auth.uid(),'TT-'||upper(left(replace(gen_random_uuid()::text,'-',''),10)),trim(meta->>'full_name'),regexp_replace(meta->>'phone','[ .-]','','g'),md,'student')
   on conflict(id) do nothing;
   select * into strict me from profiles where id=auth.uid();
 end if;
 return jsonb_build_object(
   'currentUser',to_jsonb(me)||jsonb_build_object('email',mail,'birthday',me.birth_md),
   'members',(select jsonb_agg(case when me.role='admin' then (to_jsonb(p)-'qr_token')||jsonb_build_object('email',u.email,'birthday',p.birth_md)
    else jsonb_build_object('id',p.id,'full_name',p.full_name,'student_code',p.student_code) end order by p.created_at desc)
    from profiles p join auth.users u on u.id=p.id where p.role='student' and me.role in ('teacher','admin')),
   'packages',(select jsonb_agg(p order by sort_order) from packages p where is_active or me.role='admin'),
   'promotions',(select jsonb_agg(p order by created_at,code) from promotions p where is_active and valid_until>=today),
   'studioSettings',(select to_jsonb(s) from studio_settings s where id=1),
   'passes',(select jsonb_agg(to_jsonb(u)||jsonb_build_object('name_vi',coalesce(snapshot.plan_snapshot->>'name_vi',p.name_vi),'name_en',coalesce(snapshot.plan_snapshot->>'name_en',p.name_en),'package_code',p.code,
    'category',coalesce(snapshot.plan_snapshot->>'category',p.category),'total_credits',case when snapshot.id is null then coalesce(u.total_credits,p.credits) else u.total_credits end,
    'status',case when u.remaining_credits=0 or u.status='exhausted' then 'exhausted'
    when u.expires_at<today then 'expired' when u.status='frozen' and u.freeze_end<=today then 'active' else u.status end)
    order by u.starts_at nulls last,u.created_at)
    from user_passes u join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=u.payment_id where u.user_id=me.id or me.role='admin'),
   'payments',(select jsonb_agg((to_jsonb(o)-'plan_snapshot')||jsonb_build_object('student_code',s.student_code,'student_name',s.full_name,
    'package_code',p.code,'package_name_vi',o.plan_snapshot->>'name_vi','package_name_en',o.plan_snapshot->>'name_en','reviewer',a.full_name) order by o.created_at desc)
    from payments o join packages p on p.id=o.package_id join profiles s on s.id=o.user_id left join profiles a on a.id=o.approved_by
    where o.user_id=me.id or me.role='admin'),
   'attendanceLogs',(select jsonb_agg(to_jsonb(l)||jsonb_build_object('class_title_vi',c.title_vi,'class_title_en',c.title_en,
    'student_code',s.student_code,'student_name',s.full_name,'teacher',t.full_name,'note_vi',coalesce(snapshot.plan_snapshot->>'name_vi',p.name_vi),'note_en',coalesce(snapshot.plan_snapshot->>'name_en',p.name_en)) order by l.checked_in_at desc)
    from attendance l join classes c on c.id=l.class_id join profiles s on s.id=l.user_id left join profiles t on t.id=l.checked_in_by
    left join user_passes u on u.id=l.pass_id left join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=u.payment_id
    where l.user_id=me.id or me.role='admin' or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id))),
   'classes',(select jsonb_agg(to_jsonb(c)||jsonb_build_object(
    'enrolled_leaders',(select count(*) from enrollments where class_id=c.id and dance_role='leader' and status='confirmed'),
    'enrolled_followers',(select count(*) from enrollments where class_id=c.id and dance_role='follower' and status='confirmed')) order by start_time)
    from classes c where status='scheduled' and (end_time at time zone 'Asia/Ho_Chi_Minh')::date >=today and start_time<now()+interval '60 days'
     and (me.role<>'teacher' or teacher_id is null or teacher_id=me.id)),
   'enrollments',(select jsonb_agg(e) from enrollments e where user_id=me.id and status<>'cancelled'),
   'evaluations',(select jsonb_agg(to_jsonb(e)||jsonb_build_object('date',created_at::date) order by created_at desc) from teacher_evaluations e where user_id=me.id),
   'classRecaps',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('date',r.created_at::date,'class_title_vi',c.title_vi,'class_title_en',c.title_en,'teacher_name',c.teacher_name) order by r.created_at desc)
    from class_recaps r join classes c on c.id=r.class_id where me.role<>'student' or exists(select from attendance where user_id=me.id and class_id=c.id)),
   'studentFeedbacks',(select jsonb_agg(f) from student_feedbacks f where user_id=me.id)
 );
end $$;

create or replace function public.tt_order(plan uuid, voucher text default '') returns uuid
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 m profiles; p packages; v promotions; s studio_settings; due integer; extra integer:=0; result uuid;
 today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select * into strict m from profiles where id=auth.uid() and role='student' for update;
 select * into strict p from packages where id=plan and is_active for share;
 select * into strict s from studio_settings where id=1;
 if (p.one_time_only or p.category='first_time') and
 (exists(select from user_passes where user_id=m.id) or exists(select from attendance where user_id=m.id))
 then raise exception 'FIRST_ONLY'; end if;
 due:=p.price_vnd;
 if coalesce(trim(voucher),'')<>'' then
  select * into v from promotions where code=upper(trim(voucher)) and is_active and valid_until>=today;
  if not found or v.discount_value<=0 or (v.code='BRINGFRIEND' and not (p.category='unlimited' or (p.category='session_pack' and coalesce(p.credits,0)>=10)))
   or (v.code='TANGOBDAY' and (m.birth_md is null or left(m.birth_md,2)<>to_char(today,'MM')
     or exists(select from payments where user_id=m.id and promo_code=v.code and status='approved' and extract(year from created_at at time zone 'Asia/Ho_Chi_Minh')=extract(year from today))))
   then raise exception 'BAD_PROMO'; end if;
  case v.discount_type
   when 'fixed_vnd' then due:=due-v.discount_value;
   when 'percent' then due:=due-round(due::numeric*v.discount_value/100);
   when 'bonus_session' then
    if p.credits is null then raise exception 'BAD_PROMO'; end if;
    extra:=v.discount_value;
  end case;
 end if;
 if due<=0 then raise exception 'BAD_PROMO'; end if;
 select id into result from payments where user_id=m.id and package_id=p.id and status='pending'
 and promo_code is not distinct from v.code and amount_vnd=due and account_no=s.bank_account_no and bank_id=s.bank_id;
 if found then return result; end if;
 if exists(select from payments where user_id=m.id and status='pending' and
  (package_id=p.id or (promo_code='TANGOBDAY' and v.code='TANGOBDAY') or p.one_time_only or (plan_snapshot->>'one_time_only')::boolean))
 then raise exception 'OPEN_ORDER'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,promo_code,bonus,bank_id,account_no,account_name,plan_snapshot)
 values(m.id,p.id,due,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),v.code,extra,s.bank_id,s.bank_account_no,s.bank_account_name,to_jsonb(p))
 returning id into result;
 return result;
end $$;

-- Called only inside trusted functions. One transaction locks the order and issues its pass.
create or replace function public.tt_issue(order_id uuid, reference text, provider text, reviewer uuid) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o payments; p packages;
begin
 select * into strict o from payments where id=order_id for update;
 if o.status='approved' and (o.provider_id=provider or o.bank_ref_code=reference) then return; end if;
 if o.status<>'pending' or coalesce(length(reference),0) not between 3 and 160 then raise exception 'INVALID_PAYMENT'; end if;
 select * into strict p from jsonb_populate_record(null::public.packages,o.plan_snapshot);
 perform 1 from profiles where id=o.user_id for update;
 if (p.one_time_only or p.category='first_time') and exists(select from user_passes where user_id=o.user_id) then raise exception 'FIRST_ONLY'; end if;
 update payments set status='approved',bank_ref_code=reference,provider_id=provider,approved_at=now(),approved_by=reviewer,
 verification_mode=case when provider is null then 'manual_verified' else 'auto_verified' end where id=o.id;
 insert into user_passes(user_id,package_id,payment_id,total_credits,remaining_credits,duration_days,freeze_days_allowed)
 values(o.user_id,p.id,o.id,p.credits+o.bonus,p.credits+o.bonus,p.duration_days,p.freeze_days_allowed);
end $$;

create or replace function public.tt_update(action text, item jsonb) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 me profiles; c classes; target uuid; cat text; credits_n int; price int; duration int; freeze_n int; unit_price int; title text; english text; popular boolean; side text:=item->>'danceRole'; capacity integer; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select * into strict me from profiles where id=auth.uid();
 if me.role='admin' and action not in ('recap','evaluate') then
  case action
   when 'settings' then
    if item->>'bankAccountNo' !~ '^[0-9]{5,24}$' or item->>'bankId' !~ '^[a-zA-Z0-9]{2,16}$' or trim(item->>'bankAccountName')='' then raise exception 'INVALID_ACCOUNT'; end if;
    update studio_settings set bank_account_no=item->>'bankAccountNo',bank_id=upper(item->>'bankId'),bank_account_name=item->>'bankAccountName',
     venue_name=item->>'venueName',venue_address=item->>'venueAddress',updated_at=now() where id=1;
   when 'toggle' then update packages set is_active=not is_active where id=(item->>'id')::uuid;
   when 'package' then
    target:=(item->>'id')::uuid;
    cat:=item->>'category';
    price:=(item->>'priceVnd')::integer;
    duration:=(item->>'durationDays')::integer;
    freeze_n:=coalesce((item->>'freezeDaysAllowed')::integer,0);
    credits_n:=case when cat='unlimited' then null when cat in ('first_time','single') then 1 else (item->>'credits')::integer end;
    title:=trim(item->>'nameVi');
    english:=coalesce(nullif(trim(item->>'nameEn'),''),title);
    popular:=coalesce((item->>'isPopular')::boolean,false);
    if coalesce(length(title),0) not between 1 and 100 or length(english)>100
     or coalesce(cat,'') not in ('session_pack','first_time','single','unlimited')
     or coalesce(price,0) not between 1 and 1000000000 or coalesce(duration,0) not between 1 and 3650
     or freeze_n not between 0 and duration or (cat<>'unlimited' and coalesce(credits_n,0) not between 1 and 10000)
     then raise exception 'INVALID_PACKAGE'; end if;
    unit_price:=round(price::numeric/coalesce(credits_n,ceil(duration::numeric/7)))::integer;
    if target is null then
      insert into packages(code,category,name_vi,name_en,credits,duration_days,price_vnd,effective_rate_vnd,validity_vi,validity_en,best_for_vi,best_for_en,sort_order,one_time_only,freeze_days_allowed,is_popular,is_active)
      values('TT'||upper(left(gen_random_uuid()::text,8)),cat,title,english,credits_n,duration,price,unit_price,
       duration||' ngày',duration||' days',coalesce(item->>'bestForVi',''),coalesce(item->>'bestForEn',''),
       (select coalesce(max(sort_order),0)+1 from packages),cat='first_time',freeze_n,popular,coalesce((item->>'isActive')::boolean,true));
    else
      update packages set category=cat,name_vi=title,name_en=english,credits=credits_n,duration_days=duration,
       price_vnd=price,effective_rate_vnd=unit_price,validity_vi=duration||' ngày',validity_en=duration||' days',
       best_for_vi=coalesce(item->>'bestForVi',''),best_for_en=coalesce(item->>'bestForEn',''),
       one_time_only=cat='first_time',freeze_days_allowed=freeze_n,is_popular=popular,is_active=coalesce((item->>'isActive')::boolean,is_active),
       savings_percent=0,badge_vi=null,badge_en=null where id=target;
      if not found then raise exception 'INVALID_PACKAGE'; end if;
    end if;
   when 'promo' then
    if (item->>'discountValue')::integer<=0 or (item->>'validUntil')::date<today then raise exception 'BAD_PROMO'; end if;
    insert into promotions(code,title_vi,title_en,discount_type,discount_value,valid_until)
    values(upper(trim(item->>'code')),item->>'titleVi',item->>'titleEn','fixed_vnd',(item->>'discountValue')::integer,(item->>'validUntil')::date);
   else raise exception 'FORBIDDEN';
  end case;
 elsif me.role in ('admin','teacher') then
  case action
   when 'evaluate' then
    insert into teacher_evaluations(user_id,teacher_id,teacher_name,posture,embrace,walk,musicality,connection,note_vi,note_en)
    values((item->>'userId')::uuid,me.id,me.full_name,(item->>'posture')::integer,(item->>'embrace')::integer,(item->>'walk')::integer,
     (item->>'musicality')::integer,(item->>'connection')::integer,item->>'noteVi',item->>'noteEn');
   when 'recap' then
    select * into strict c from classes where id=(item->>'classId')::uuid and (teacher_id is null or teacher_id=me.id or me.role='admin');
    if coalesce(item->>'videoUrl','')<>'' and item->>'videoUrl' !~ '^https://' then raise exception 'INVALID_URL'; end if;
    insert into class_recaps(class_id,created_by,summary_vi,summary_en,key_points_vi,key_points_en,video_url)
    values(c.id,me.id,item->>'summaryVi',item->>'summaryEn',array(select jsonb_array_elements_text(item->'keyPointsVi')),
     array(select jsonb_array_elements_text(item->'keyPointsEn')),item->>'videoUrl')
    on conflict(class_id) do update set summary_vi=excluded.summary_vi,summary_en=excluded.summary_en,key_points_vi=excluded.key_points_vi,
     key_points_en=excluded.key_points_en,video_url=excluded.video_url,created_by=me.id;
   else raise exception 'FORBIDDEN';
  end case;
 else
  case action
   when 'freeze' then
    update user_passes set freeze_used=true,status='frozen',freeze_start=today,freeze_end=today+freeze_days_allowed,expires_at=expires_at+freeze_days_allowed
    where id=(item->>'id')::uuid and user_id=me.id and status='active' and expires_at>=today and not freeze_used and freeze_days_allowed>0;
    if not found then raise exception 'NO_PASS'; end if;
   when 'book' then
    select * into strict c from classes where id=(item->>'classId')::uuid and status='scheduled' and end_time>now() for update;
    capacity:=case when side='leader' then c.max_leaders else c.max_followers end;
    insert into enrollments(class_id,user_id,dance_role,partner_name,status)
    values(c.id,me.id,side,item->>'partnerName',case when (select count(*) from enrollments where class_id=c.id and dance_role=side and status='confirmed')>=capacity then 'waitlist' else 'confirmed' end);
   when 'cancel' then delete from enrollments where user_id=me.id and class_id=(item->>'classId')::uuid;
   when 'feedback' then
    if not exists(select from attendance where user_id=me.id and class_id=(item->>'classId')::uuid) then raise exception 'FORBIDDEN'; end if;
    insert into student_feedbacks(class_id,user_id,rating,pace_level,comment)
    values((item->>'classId')::uuid,me.id,(item->>'rating')::integer,item->>'pace',item->>'comment')
    on conflict(class_id,user_id) do update set rating=excluded.rating,pace_level=excluded.pace_level,comment=excluded.comment;
   else raise exception 'FORBIDDEN';
  end case;
 end if;
end $$;


revoke execute on function public.tt_issue(uuid,text,text,uuid) from public,anon,authenticated;
revoke execute on function public.tt_state(),public.tt_order(uuid,text),public.tt_update(text,jsonb) from public,anon;
grant execute on function public.tt_state(),public.tt_order(uuid,text),public.tt_update(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
