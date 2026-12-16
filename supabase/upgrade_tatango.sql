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
