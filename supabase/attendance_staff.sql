-- After registration_catalog.sql. Existing members keep their roles and passes.
begin;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin','teacher','reception','student'));
alter table public.attendance drop constraint if exists attendance_method_check;
alter table public.attendance add constraint attendance_method_check check (method in ('qr','manual','self'));
alter table public.attendance add column if not exists credits_before integer;
alter table public.attendance add column if not exists credits_after integer;

create table if not exists public.tt_role_history(
 id uuid primary key default gen_random_uuid(), changed_at timestamptz not null default now(),
 actor uuid not null, member uuid not null, old_role text not null, new_role text not null
);
create table if not exists public.tt_class_codes(
 class_id uuid references public.classes(id) on delete cascade, issuer uuid references public.profiles(id) on delete cascade,
 code uuid not null default gen_random_uuid(), valid_until timestamptz not null, primary key(class_id,issuer)
);
alter table public.tt_role_history enable row level security;
alter table public.tt_class_codes enable row level security;
revoke all on public.tt_role_history,public.tt_class_codes from public,anon,authenticated;

create or replace function public.tt_staff(member_id uuid, expected text, desired text) returns void
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 if not exists(select from profiles where id=auth.uid() and role='admin')
    or member_id=auth.uid() or coalesce(desired,'') not in ('student','teacher','reception')
    or expected=desired then raise exception 'FORBIDDEN'; end if;
 update profiles set role=desired where id=member_id and role=expected and role<>'admin';
 if not found then raise exception 'STALE_ROLE'; end if;
 delete from tt_class_codes where issuer=member_id;
 insert into tt_role_history(actor,member,old_role,new_role) values(auth.uid(),member_id,expected,desired);
end $$;

create or replace function public.tt_class_code(session_id uuid) returns uuid
 language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare v uuid;
begin
 if not exists(select from classes c join profiles p on p.id=auth.uid() where c.id=session_id
   and (p.role in ('admin','reception') or (p.role='teacher' and (c.teacher_id is null or c.teacher_id=p.id)))
   and c.status='scheduled' and c.credit_cost>0 and now() between c.start_time-interval '30 minutes' and c.end_time
   and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=(now() at time zone 'Asia/Ho_Chi_Minh')::date)
 then raise exception 'QR_WINDOW'; end if;
 insert into tt_class_codes(class_id,issuer,valid_until) values(session_id,auth.uid(),now()+interval '90 seconds')
 on conflict(class_id,issuer) do update set code=excluded.code,valid_until=excluded.valid_until returning code into v;
 return v;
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
 where up.user_id=m.id and (up.status in ('pending_activation','active') or (up.status='frozen' and up.freeze_end<=today))
 and (up.expires_at is null or up.expires_at>=today)
 and (up.remaining_credits>=c.credit_cost or (up.remaining_credits is null and c.class_type='practilonga' and extract(isodow from today)=3))
 order by up.starts_at is null,up.remaining_credits is not null,up.expires_at,up.created_at limit 1 for update of up;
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
    from user_passes u join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=u.payment_id where u.user_id=me.id or me.role='admin'),
   'payments',(select jsonb_agg((to_jsonb(o)-'plan_snapshot')||jsonb_build_object('student_code',s.student_code,'student_name',s.full_name,
    'package_code',p.code,'package_name_vi',o.plan_snapshot->>'name_vi','package_name_en',o.plan_snapshot->>'name_en','reviewer',a.full_name) order by o.created_at desc)
    from payments o join packages p on p.id=o.package_id join profiles s on s.id=o.user_id left join profiles a on a.id=o.approved_by
    where o.user_id=me.id or me.role='admin'),
   'attendanceLogs',(select jsonb_agg(to_jsonb(l)||jsonb_build_object('class_title_vi',c.title_vi,'class_title_en',c.title_en,
    'student_code',s.student_code,'student_name',s.full_name,'teacher',t.full_name,'note_vi',coalesce(snapshot.plan_snapshot->>'name_vi',p.name_vi),'note_en',coalesce(snapshot.plan_snapshot->>'name_en',p.name_en)) order by l.checked_in_at desc)
    from attendance l join classes c on c.id=l.class_id join profiles s on s.id=l.user_id left join profiles t on t.id=l.checked_in_by
    left join user_passes u on u.id=l.pass_id left join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=u.payment_id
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
revoke execute on function public.tt_staff(uuid,text,text),public.tt_class_code(uuid) from public,anon;
grant execute on function public.tt_staff(uuid,text,text),public.tt_class_code(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
