-- Run after attendance_staff.sql and sheets.sql. Preserve existing order amounts and snapshots.
begin;
update public.promotions set is_active=false where code in ('TANGOBDAY','BRINGFRIEND');
insert into public.packages(code,category,name_vi,name_en,credits,duration_days,price_vnd,effective_rate_vnd,validity_vi,validity_en,best_for_vi,best_for_en,sort_order)
values('COUPLE','single','Vé đôi','2 to Tango',1,1,220000,110000,'Cùng một tối','Same evening','1 Leader + 1 Follower','1 Leader + 1 Follower',7) on conflict(code) do nothing;
update public.packages set
 sort_order=array_position(array['UNL3M','PACK20','PACK15','PACK10','WALKIN','FIRST80','COUPLE','UNL6M'],code),
 name_vi=case code when 'UNL3M' then 'Không giới hạn 3 tháng' when 'UNL6M' then 'Không giới hạn 6 tháng' when 'WALKIN' then 'Walk-in' when 'FIRST80' then 'Thử lần đầu' when 'COUPLE' then 'Vé đôi' else 'Gói '||credits||' buổi' end,
 badge_vi=case when code='PACK20' then 'Tiện lợi nhất' end,
 badge_en=case when code='PACK20' then 'Most convenient' end,
 is_popular=(code='UNL3M')
where code in ('UNL3M','PACK20','PACK15','PACK10','WALKIN','FIRST80','COUPLE','UNL6M');

alter table public.payments
 add column if not exists partner_id uuid references public.profiles(id),
 add column if not exists partner_code text,
 add column if not exists pair_role text,
 add column if not exists pair_class uuid references public.classes(id);
alter table public.user_passes
 add column if not exists partner_payment uuid unique references public.payments(id),
 add column if not exists pair_class uuid references public.classes(id),
 add column if not exists pair_role text;
create unique index if not exists tt_one_pair on public.user_passes(user_id,pair_class) where pair_class is not null;

create table if not exists public.tt_adjustments(
 id uuid primary key, member uuid references public.profiles(id), actor uuid not null references public.profiles(id),
 created_at timestamptz not null default now(), action text not null, target uuid not null,
 amount integer not null, reason text not null, before_value text, after_value text
);
alter table public.tt_adjustments enable row level security;
revoke all on public.tt_adjustments from public,anon,authenticated;

create or replace function public.tt_adjust(request_id uuid, action_name text, target_id uuid, quantity integer, note text, expected text)
returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o payments; u user_passes; m uuid; b text; a text; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 if coalesce(quantity,0)<1 or coalesce(length(trim(note)),0) not between 3 and 240 then raise exception 'INVALID_CHANGE'; end if;
 if exists(select from tt_adjustments where id=request_id) then return; end if;
 case action_name
 when 'discount' then
  select * into o from payments where id=target_id and status='pending' for update;
  if not found or o.amount_vnd<=quantity or expected is distinct from o.amount_vnd::text then raise exception 'INVALID_CHANGE'; end if;
  m:=o.user_id; b:=o.amount_vnd::text; a:=(o.amount_vnd-quantity)::text;
  update payments set amount_vnd=o.amount_vnd-quantity where id=o.id;
 when 'gift' then
  select id into m from profiles where id=target_id and role='student' for update;
  if not found or quantity<>1 or exists(select from payments where user_id=target_id and status='pending' and (plan_snapshot->>'one_time_only')::boolean) then raise exception 'INVALID_CHANGE'; end if;
  insert into user_passes(user_id,package_id,total_credits,remaining_credits,duration_days,freeze_days_allowed)
    select m,id,1,1,duration_days,0 from packages where code='WALKIN' returning id::text into a;
  if not found then raise exception 'INVALID_CHANGE'; end if;
 when 'bonus','extend' then
  select * into u from user_passes where id=target_id and pair_class is null for update;
  if not found then raise exception 'INVALID_CHANGE'; end if;
  m:=u.user_id;
  if action_name='bonus' then
   if u.remaining_credits is null or quantity>100 or expected is distinct from u.remaining_credits::text or u.expires_at<today then raise exception 'INVALID_CHANGE'; end if;
   b:=u.remaining_credits::text; a:=(u.remaining_credits+quantity)::text;
   update user_passes set total_credits=coalesce(total_credits,remaining_credits)+quantity,remaining_credits=remaining_credits+quantity,
    status=case when status='exhausted' then 'active' else status end where id=u.id;
  else
   b:=coalesce(u.expires_at::text,u.duration_days::text);
   if expected is distinct from b or quantity>3650 or u.remaining_credits=0 then raise exception 'INVALID_CHANGE'; end if;
   update user_passes set duration_days=duration_days+quantity,
    expires_at=case when expires_at is not null then greatest(expires_at,today-1)+quantity end,
    status=case when status='expired' then 'active' else status end where id=u.id returning coalesce(expires_at::text,duration_days::text) into a;
  end if;
 else raise exception 'INVALID_CHANGE';
 end case;
 insert into tt_adjustments(id,actor,member,action,target,amount,reason,before_value,after_value)
 values(request_id,auth.uid(),m,action_name,target_id,quantity,trim(note),b,a);
end $$;

create or replace function public.tt_pair_order(partner text, session_id uuid, side text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p packages; s studio_settings; other uuid; result uuid; buyer uuid:=auth.uid();
begin
 select id into other from profiles where student_code=upper(trim(partner)) and role='student' and id<>buyer;
 if other is null or coalesce(side,'') not in ('leader','follower') then raise exception 'BAD_PARTNER'; end if;
 perform id from profiles where id in (buyer,other) order by id for update;
 if (select count(*) from profiles where id in (buyer,other) and role='student')<>2 then raise exception 'FORBIDDEN'; end if;
 if not exists(select from classes where id=session_id and status='scheduled' and class_type='practilonga' and credit_cost=1 and end_time>now() and start_time<now()+interval '60 days') then raise exception 'WRONG_SESSION'; end if;
 select * into strict p from packages where code='COUPLE' and is_active for share;
 select * into strict s from studio_settings where id=1;
 select id into result from payments where user_id=buyer and partner_id=other and pair_class=session_id and pair_role=side and status='pending';
 if found then return result; end if;
 if exists(select from payments where status='pending' and user_id=buyer and (partner_id is not null or (plan_snapshot->>'one_time_only')::boolean))
   or exists(select from user_passes where pair_class=session_id and user_id in (buyer,other))
   or exists(select from attendance where class_id=session_id and user_id in (buyer,other))
 then raise exception 'PAIR_CONFLICT'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,bank_id,account_no,account_name,plan_snapshot,partner_id,partner_code,pair_class,pair_role)
 values(buyer,p.id,p.price_vnd,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),s.bank_id,s.bank_account_no,s.bank_account_name,to_jsonb(p),other,upper(trim(partner)),session_id,side)
 returning id into result;
 return result;
end $$;


create table if not exists public.tt_banners(
 id uuid primary key default gen_random_uuid(), slot text not null check(slot in ('hero','partner')),
 title text not null, tagline text not null default '', link text, picture text,
 active boolean not null default true, begins date, ends date, position integer not null default 1,
 revision uuid not null default gen_random_uuid(), clicks bigint not null default 0,
 check(ends is null or begins is null or begins<=ends),
 check(length(title) between 1 and 90 and length(tagline)<=120 and position between 1 and 999),
 check(link is null or (length(link)<=1024 and link ~ '^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[^[:space:]]*)?$')),
 check(picture is null or (length(picture)<=1000000 and picture ~ '^data:image/(jpeg|png|webp);base64,'))
);
alter table public.tt_banners enable row level security;
revoke all on public.tt_banners from public,anon,authenticated;
insert into public.tt_banners(slot,title,tagline,link) values
('hero','Wednesday Practilonga','Pre-Christmas Edition',null),
('partner','OCHO SHOES','Made by dancers, for dancers.','https://ochoshoes.com/');

create or replace function public.tt_ads() returns jsonb language sql stable security definer
set search_path=pg_catalog,public,pg_temp set timezone='Asia/Ho_Chi_Minh' as $$
 select coalesce(jsonb_agg(to_jsonb(b) order by b.position,b.id),'[]') from (
 select id,slot,title,tagline,link,active,begins,ends,position,revision,picture is not null as custom,
 case when exists(select from profiles where id=auth.uid() and role='admin') then clicks end as clicks
 from tt_banners where (active and (begins is null or begins<=current_date) and (ends is null or ends>=current_date))
 or exists(select from profiles where id=auth.uid() and role='admin')) b
$$;
create or replace function public.tt_art(version_id uuid) returns text language sql stable security definer
set search_path=pg_catalog,public,pg_temp set timezone='Asia/Ho_Chi_Minh' as $$
 select picture from tt_banners where revision=version_id and
 ((active and (begins is null or begins<=current_date) and (ends is null or ends>=current_date))
 or exists(select from profiles where id=auth.uid() and role='admin'))
$$;
create or replace function public.tt_click(banner_id uuid) returns void language sql security definer
set search_path=pg_catalog,public,pg_temp set timezone='Asia/Ho_Chi_Minh' as $$
 update tt_banners set clicks=clicks+1 where id=banner_id and active and (begins is null or begins<=current_date) and (ends is null or ends>=current_date)
$$;
create or replace function public.tt_save_ad(item jsonb) returns void language plpgsql security definer
set search_path=pg_catalog,public,pg_temp as $$
declare b tt_banners;
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 if item->>'id' is not null then
  select * into strict b from tt_banners where id=(item->>'id')::uuid and revision=(item->>'revision')::uuid for update;
 end if;
 b.slot:=item->>'slot'; b.title:=trim(item->>'title'); b.tagline:=coalesce(trim(item->>'tagline'),'');
 b.link:=nullif(trim(item->>'link'),''); b.begins:=nullif(item->>'begins','')::date; b.ends:=nullif(item->>'ends','')::date;
 b.position:=(item->>'position')::int; b.active:=(item->>'active')::boolean;
 if item ? 'picture' then b.picture:=item->>'picture'; end if;
 if b.slot='partner' and b.link is null then raise exception 'INVALID_CHANGE'; end if;
 insert into tt_banners(id,slot,title,tagline,link,picture,begins,ends,position,active)
 values(coalesce(b.id,gen_random_uuid()),b.slot,b.title,b.tagline,b.link,b.picture,b.begins,b.ends,b.position,b.active)
 on conflict(id) do update set slot=b.slot,title=b.title,tagline=b.tagline,link=b.link,picture=b.picture,begins=b.begins,ends=b.ends,position=b.position,active=b.active,revision=gen_random_uuid();
end $$;
revoke execute on function public.tt_ads(),public.tt_art(uuid),public.tt_click(uuid),public.tt_save_ad(jsonb),public.tt_pair_order(text,uuid,text),public.tt_adjust(uuid,text,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.tt_ads(),public.tt_art(uuid),public.tt_click(uuid) to authenticated,anon;
grant execute on function public.tt_save_ad(jsonb),public.tt_pair_order(text,uuid,text),public.tt_adjust(uuid,text,uuid,integer,text,text) to authenticated;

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
 if p.code='COUPLE' then raise exception 'BAD_PARTNER'; end if;
 if coalesce(trim(voucher),'')<>'' then raise exception 'BAD_PROMO'; end if;
 due:=p.price_vnd;
 if due<=0 then raise exception 'BAD_PROMO'; end if;
 select id into result from payments where user_id=m.id and package_id=p.id and status='pending'
 and promo_code is not distinct from v.code and amount_vnd=due and account_no=s.bank_account_no and bank_id=s.bank_id;
 if found then return result; end if;
 if exists(select from payments where user_id=m.id and status='pending' and
  (package_id=p.id or p.one_time_only or (plan_snapshot->>'one_time_only')::boolean))
 then raise exception 'OPEN_ORDER'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,promo_code,bonus,bank_id,account_no,account_name,plan_snapshot)
 values(m.id,p.id,due,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),v.code,extra,s.bank_id,s.bank_account_no,s.bank_account_name,to_jsonb(p))
 returning id into result;
 return result;
end $$;

create or replace function public.tt_issue(order_id uuid, reference text, provider text, reviewer uuid) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o payments; p packages; dt date;
begin
 select * into strict o from payments where id=order_id for update;
 if o.status='approved' and (o.provider_id=provider or o.bank_ref_code=reference) then return; end if;
 if o.status<>'pending' or coalesce(length(reference),0) not between 3 and 160 then raise exception 'INVALID_PAYMENT'; end if;
 select * into strict p from jsonb_populate_record(null::public.packages,o.plan_snapshot);
 perform 1 from profiles where id in(o.user_id,o.partner_id) order by id for update;
 if o.partner_id is not null then
  select (start_time at time zone 'Asia/Ho_Chi_Minh')::date into dt from classes where id=o.pair_class and end_time>now() and status='scheduled' and credit_cost=1;
  if dt is null or (select count(*) from profiles where id in(o.user_id,o.partner_id) and role='student')<>2
   or exists(select from attendance where user_id in(o.user_id,o.partner_id) and class_id=o.pair_class)
   or exists(select from user_passes where user_id in(o.user_id,o.partner_id) and pair_class=o.pair_class)
   or exists(select from payments where status='pending' and user_id in(o.user_id,o.partner_id) and (plan_snapshot->>'one_time_only')::boolean)
  then raise exception 'PAIR_CONFLICT'; end if;
 end if;
 if (p.one_time_only or p.category='first_time') and exists(select from user_passes where user_id=o.user_id) then raise exception 'FIRST_ONLY'; end if;
 update payments set status='approved',bank_ref_code=reference,provider_id=provider,approved_at=now(),approved_by=reviewer,
 verification_mode=case when provider is null then 'manual_verified' else 'auto_verified' end where id=o.id;
 if o.partner_id is not null then
  insert into user_passes(user_id,package_id,payment_id,partner_payment,pair_class,pair_role,total_credits,remaining_credits,duration_days,starts_at,expires_at,status)
   values(o.user_id,p.id,o.id,null,o.pair_class,o.pair_role,1,1,1,dt,dt,'active'),
   (o.partner_id,p.id,null,o.id,o.pair_class,case o.pair_role when 'leader' then 'follower' else 'leader' end,1,1,1,dt,dt,'active');
  return;
 end if;
 insert into user_passes(user_id,package_id,payment_id,total_credits,remaining_credits,duration_days,freeze_days_allowed)
 values(o.user_id,p.id,o.id,p.credits+o.bonus,p.credits+o.bonus,p.duration_days,p.freeze_days_allowed);
end $$;
create or replace function public.tt_checkin(token text, session_id uuid, via text) returns text
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 actor_role text; m profiles; c classes; u user_passes; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select role into actor_role from profiles where id=auth.uid() for no key update;
 if via='self' then
   if actor_role is distinct from 'student' then raise exception 'FORBIDDEN'; end if;
 elsif coalesce(via,'') not in ('qr','manual') or coalesce(actor_role,'') not in ('teacher','admin','reception') then
   raise exception 'FORBIDDEN';
 end if;
 select * into c from classes where id=session_id and status='scheduled' and credit_cost>0
 and (start_time at time zone 'Asia/Ho_Chi_Minh')::date=today and (actor_role<>'teacher' or teacher_id is null or teacher_id=auth.uid());
 if not found then raise exception 'WRONG_SESSION'; end if;
 if via='self' and (now() not between c.start_time-interval '30 minutes' and c.end_time or not exists(
   select from tt_class_codes q join profiles p on p.id=q.issuer where q.class_id=c.id and q.code::text=token
   and q.valid_until>now() and (p.role in ('reception','admin') or (p.role='teacher' and (c.teacher_id is null or c.teacher_id=p.id)))
 )) then raise exception 'EXPIRED_QR'; end if;
 select * into m from profiles where role='student' and ((via='self' and id=auth.uid()) or (via='qr' and qr_token=trim(token)) or (via='manual' and student_code=upper(trim(token)))) for update;
 if not found then raise exception 'UNKNOWN_STUDENT'; end if;
 if exists(select from attendance where class_id=c.id and user_id=m.id) then raise exception 'DUPLICATE_SCAN'; end if;
 select up.* into u from user_passes up join packages p on p.id=up.package_id
 where up.user_id=m.id and (up.pair_class is null or up.pair_class=c.id) and (up.status in ('pending_activation','active') or (up.status='frozen' and up.freeze_end<=today))
 and (up.expires_at is null or up.expires_at>=today)
 and (up.remaining_credits>=c.credit_cost or (up.remaining_credits is null and c.class_type='practilonga' and extract(isodow from today)=3))
 order by up.pair_class is null,up.starts_at is null,up.remaining_credits is not null,up.expires_at,up.created_at limit 1 for update of up;
 if not found then raise exception 'NO_PASS'; end if;
 update user_passes set starts_at=coalesce(starts_at,today),expires_at=coalesce(expires_at,today+duration_days-1),
  remaining_credits=remaining_credits-c.credit_cost,status=case when remaining_credits=c.credit_cost then 'exhausted' else 'active' end where id=u.id;
 insert into attendance(user_id,class_id,checked_in_by,method,pass_id,credits_before,credits_after) values(m.id,c.id,auth.uid(),via,u.id,u.remaining_credits,u.remaining_credits-c.credit_cost);
 update profiles set last_attended_at=now(),total_attended=total_attended+1 where id=m.id;
 return m.full_name;
end $$;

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
   'banners',tt_ads(),
   'adjustments',(select jsonb_agg(to_jsonb(d) order by d.created_at desc) from
     (select j.*,s.student_code,s.full_name,r.full_name as actor_name from tt_adjustments j join profiles s on s.id=j.member join profiles r on r.id=j.actor where me.role='admin' order by j.created_at desc limit 100) d),
   'staff',(select jsonb_agg(jsonb_build_object('id',p.id,'fullName',p.full_name,'email',u.email,'studentCode',p.student_code,'role',p.role) order by p.full_name)
     from profiles p join auth.users u on u.id=p.id where me.role='admin' and p.role in ('teacher','reception')),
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
    from user_passes u join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=coalesce(u.payment_id,u.partner_payment) where u.user_id=me.id or me.role='admin'),
   'payments',(select jsonb_agg((to_jsonb(o)-'plan_snapshot')||jsonb_build_object('student_code',s.student_code,'student_name',s.full_name,
    'package_code',p.code,'package_name_vi',o.plan_snapshot->>'name_vi','package_name_en',o.plan_snapshot->>'name_en','reviewer',a.full_name,'pair_time',(select start_time from classes where id=o.pair_class),'discount',greatest(0,(o.plan_snapshot->>'price_vnd')::integer-o.amount_vnd)) order by o.created_at desc)
    from payments o join packages p on p.id=o.package_id join profiles s on s.id=o.user_id left join profiles a on a.id=o.approved_by
    where o.user_id=me.id or me.role='admin'),
   'attendanceLogs',(select jsonb_agg(to_jsonb(l)||jsonb_build_object('class_title_vi',c.title_vi,'class_title_en',c.title_en,
    'student_code',s.student_code,'student_name',s.full_name,'teacher',t.full_name,'note_vi',coalesce(snapshot.plan_snapshot->>'name_vi',p.name_vi),'note_en',coalesce(snapshot.plan_snapshot->>'name_en',p.name_en)) order by l.checked_in_at desc)
    from attendance l join classes c on c.id=l.class_id join profiles s on s.id=l.user_id left join profiles t on t.id=l.checked_in_by
    left join user_passes u on u.id=l.pass_id left join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=coalesce(u.payment_id,u.partner_payment)
    where l.user_id=me.id or me.role='admin' or (me.role='reception' and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=today) or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id))),
   'classes',(select jsonb_agg(to_jsonb(c)||jsonb_build_object(
    'enrolled_leaders',(select count(*) from enrollments where class_id=c.id and dance_role='leader' and status='confirmed'),
    'enrolled_followers',(select count(*) from enrollments where class_id=c.id and dance_role='follower' and status='confirmed')) order by start_time)
    from classes c where status='scheduled' and (end_time at time zone 'Asia/Ho_Chi_Minh')::date >=today and start_time<now()+interval '60 days'
     and (me.role<>'teacher' or teacher_id is null or teacher_id=me.id)),
   'enrollments',(select jsonb_agg(e) from enrollments e where user_id=me.id and status<>'cancelled'),
   'evaluations',(select jsonb_agg(to_jsonb(e)||jsonb_build_object('date',created_at::date) order by created_at desc) from teacher_evaluations e where user_id=me.id),
   'classRecaps',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('date',r.created_at::date,'class_title_vi',c.title_vi,'class_title_en',c.title_en,'teacher_name',c.teacher_name) order by r.created_at desc)
    from class_recaps r join classes c on c.id=r.class_id where me.role in ('admin','teacher') or exists(select from attendance where user_id=me.id and class_id=c.id)),
   'studentFeedbacks',(select jsonb_agg(f) from student_feedbacks f where user_id=me.id)
 );
end $$;

create or replace function public.tt_update(action text, item jsonb) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare
 me profiles; c classes; target uuid; cat text; credits_n int; price int; duration int; freeze_n int; unit_price int; title text; english text; popular boolean; side text:=item->>'danceRole'; capacity integer; today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 select * into strict me from profiles where id=auth.uid();
 if me.role='reception' then raise exception 'FORBIDDEN'; end if;
 if me.role='admin' and action not in ('recap','evaluate') then
  case action
   when 'settings' then
    if item->>'bankAccountNo' !~ '^[0-9]{5,24}$' or item->>'bankId' !~ '^[a-zA-Z0-9]{2,16}$' or trim(item->>'bankAccountName')='' then raise exception 'INVALID_ACCOUNT'; end if;
    update studio_settings set bank_account_no=item->>'bankAccountNo',bank_id=upper(item->>'bankId'),bank_account_name=item->>'bankAccountName',
     venue_name=item->>'venueName',venue_address=item->>'venueAddress',updated_at=now() where id=1;
   when 'toggle' then update packages set is_active=not is_active where id=(item->>'id')::uuid;
   when 'package' then
    perform pg_advisory_xact_lock(741816);
    if char_length(item->>'badgeVi')>36 or char_length(item->>'badgeEn')>36 then raise exception 'INVALID_PACKAGE'; end if;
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
    if exists(select from packages where id=target and code='COUPLE') and (cat<>'single' or duration<>1 or freeze_n<>0) then raise exception 'INVALID_PACKAGE'; end if;
    if target is null then
      insert into packages(code,category,name_vi,name_en,credits,duration_days,price_vnd,effective_rate_vnd,validity_vi,validity_en,best_for_vi,best_for_en,sort_order,one_time_only,freeze_days_allowed,is_popular,is_active)
      values('TT'||upper(left(gen_random_uuid()::text,8)),cat,title,english,credits_n,duration,price,unit_price,
       duration||' ngày',duration||' days',coalesce(item->>'bestForVi',''),coalesce(item->>'bestForEn',''),
       (select coalesce(max(sort_order),0)+1 from packages),cat='first_time',freeze_n,popular,coalesce((item->>'isActive')::boolean,true)) returning id into target;
    else
      update packages set category=cat,name_vi=title,name_en=english,credits=credits_n,duration_days=duration,
       price_vnd=price,effective_rate_vnd=unit_price,validity_vi=duration||' ngày',validity_en=duration||' days',
       best_for_vi=coalesce(item->>'bestForVi',''),best_for_en=coalesce(item->>'bestForEn',''),
       one_time_only=cat='first_time',freeze_days_allowed=freeze_n,is_popular=popular,is_active=coalesce((item->>'isActive')::boolean,is_active),
       savings_percent=0 where id=target;
      if not found then raise exception 'INVALID_PACKAGE'; end if;
    end if;
    update packages set badge_vi=nullif(trim(item->>'badgeVi'),''),badge_en=nullif(trim(item->>'badgeEn'),'') where id=target;
    if item->>'sortOrder' is not null then
     with ranked as (select id,row_number() over(order by sort_order,code) as n from packages where id<>target),
     pos as (select greatest(1,least((item->>'sortOrder')::int,(select count(*) from packages))) as desired)
     update packages p set sort_order=case when p.id=target then pos.desired else (select n+(n>=pos.desired)::int from ranked where id=p.id) end from pos;
    end if;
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

create or replace function public.tt_bank(code_in text, amount integer, account text, bank text, event_id text, reference text)
 returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare oid uuid;
begin
 select id into strict oid from payments where transfer_code=code_in and amount_vnd=amount and amount>0
  and account_no=account and upper(bank_id)=upper(bank) and length(trim(event_id))>0 for update;
 perform tt_issue(oid,upper(trim(reference)),event_id,null);
end $$;
create or replace function public.tt_review_amount(order_id uuid, accept boolean, reference text, expected integer) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 perform 1 from payments where id=order_id and amount_vnd=expected for update;
 if not found then raise exception 'STALE_TOTAL'; end if;
 if accept then perform tt_issue(order_id,upper(trim(reference)),null,auth.uid());
 else
  update payments set status='rejected',approved_by=auth.uid(),approved_at=now() where id=order_id and status='pending';
  if not found then raise exception 'INVALID_PAYMENT'; end if;
 end if;
end $$;

revoke execute on function public.tt_review_amount(uuid,boolean,text,integer) from public,anon;
grant execute on function public.tt_review_amount(uuid,boolean,text,integer) to authenticated;
create or replace function public.tt_review(order_id uuid, accept boolean, reference text) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 perform 1 from payments where id=order_id for update;
 if accept and exists(select from tt_adjustments where target=order_id and action='discount') then raise exception 'STALE_TOTAL'; end if;
 if accept then perform tt_issue(order_id,upper(trim(reference)),null,auth.uid());
 else
  update payments set status='rejected',approved_by=auth.uid(),approved_at=now() where id=order_id and status='pending';
  if not found then raise exception 'INVALID_PAYMENT'; end if;
 end if;
end $$;
create or replace function public.tt_sheet_data(sync_key text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,pg_temp set timezone='Asia/Ho_Chi_Minh' as $$
begin
 if length(sync_key) is distinct from 72 or not exists(
  select from tt_sheet_access a join profiles p on p.id=a.owner_id and p.role='admin'
  where a.fingerprint=sha256(convert_to(sync_key,'UTF8'))
 ) then raise exception 'FORBIDDEN'; end if;
 return jsonb_build_array(
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from s.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,'••••'||right(s.phone,4),right(s.birth_md,2)||'/'||left(s.birth_md,2),s.total_attended) order by s.created_at desc,s.id),'[]') from profiles s where s.role='student'),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from o.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,o.plan_snapshot->>'name_vi',o.amount_vnd,case o.status when 'approved' then 'Đã duyệt' when 'rejected' then 'Từ chối' else 'Chờ duyệt' end,round(extract(epoch from o.approved_at::timestamp)/86400+25569,7),o.promo_code) order by o.created_at desc,o.id),'[]') from payments o join profiles s on s.id=o.user_id),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from e.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,c.title_vi,round(extract(epoch from c.start_time::timestamp)/86400+25569,7),e.dance_role,case e.status when 'confirmed' then 'Đã đặt' when 'waitlist' then 'Chờ chỗ' else 'Đã hủy' end) order by e.created_at desc,e.id),'[]') from enrollments e join profiles s on s.id=e.user_id join classes c on e.class_id=c.id),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from a.checked_in_at::timestamp)/86400+25569,7),s.student_code,s.full_name,c.title_vi,coalesce(o.plan_snapshot->>'name_vi',p.name_vi),a.credits_before,a.credits_after,case a.method when 'self' then 'Tự quét QR' when 'qr' then 'Quét thẻ' else 'Thủ công' end,r.full_name) order by a.checked_in_at desc,a.id),'[]') from attendance a join profiles s on s.id=a.user_id join classes c on a.class_id=c.id left join profiles r on r.id=a.checked_in_by left join user_passes u on u.id=a.pass_id left join payments o on o.id=coalesce(u.payment_id,u.partner_payment) left join packages p on p.id=u.package_id),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from u.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,coalesce(o.plan_snapshot->>'name_vi',p.name_vi),coalesce(u.total_credits::text,'Không hạn'),u.remaining_credits,u.expires_at-date '1899-12-30',case when u.remaining_credits=0 or u.status='exhausted' then 'Hết buổi' when u.expires_at<current_date then 'Hết hạn' when u.status='frozen' and u.freeze_end>current_date then 'Bảo lưu' when u.status='pending_activation' then 'Chờ buổi đầu' else 'Đang dùng' end) order by u.created_at desc,u.id),'[]') from user_passes u join profiles s on s.id=u.user_id join packages p on p.id=u.package_id left join payments o on o.id=coalesce(u.payment_id,u.partner_payment)),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from o.approved_at::timestamp)/86400+25569,7),s.student_code,o.plan_snapshot->>'name_vi',o.amount_vnd,case o.verification_mode when 'auto_verified' then 'Tự động' else 'Thủ công' end) order by o.approved_at desc,o.id),'[]') from payments o join profiles s on s.id=o.user_id where o.status='approved'),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from h.changed_at::timestamp)/86400+25569,7),r.full_name,s.full_name,s.student_code,h.old_role,h.new_role) order by h.changed_at desc,h.id),'[]') from tt_role_history h left join profiles s on s.id=h.member left join profiles r on r.id=h.actor)
 );
end $$;
notify pgrst,'reload schema';
commit;
