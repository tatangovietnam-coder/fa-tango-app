-- Apply after practilonga.sql. A guest has one seat on a paid ticket, never a login or a transferable pass.
begin;
create table public.tt_pair_guests(
 payment_id uuid primary key references public.payments(id),
 full_name text not null check(length(full_name) between 2 and 120),
 phone text check(phone ~ '^\+?[0-9]{9,15}$'),
 requested_at timestamptz,
 checked_at timestamptz,
 staff uuid references public.profiles(id),
 claim_code text unique,
 claimant uuid references public.profiles(id),
 linked_user uuid references public.profiles(id),
 verified_by uuid references public.profiles(id),
 verified_at timestamptz
);
alter table public.tt_pair_guests enable row level security;
revoke all on public.tt_pair_guests from public,anon,authenticated;
create index tt_guest_linked on public.tt_pair_guests(linked_user) where linked_user is not null;

create or replace function public.tt_pair_order(partner text, session_id uuid, side text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p packages; s studio_settings; other uuid; match_code text; digits text:=regexp_replace(trim(partner),'[ .-]','','g'); result uuid; buyer uuid:=auth.uid();
begin
 if not exists(select from profiles where id=buyer and role='student') then raise exception 'FORBIDDEN'; end if;
 select (array_agg(id))[1],min(student_code) into other,match_code from profiles
 where role='student' and (student_code=upper(trim(partner)) or
  (digits ~ '^\+?[0-9]{9,15}$' and regexp_replace(phone,'^\+84','0')=regexp_replace(digits,'^\+84','0')))
 having count(*)=1;
 if other=buyer then raise exception 'BAD_PARTNER'; end if;
 if other is null or coalesce(side,'') not in ('leader','follower') then raise exception 'BAD_PARTNER'; end if;
 perform id from profiles where id in (buyer,other) order by id for update;
 if (select count(*) from profiles where id in (buyer,other) and role='student')<>2 then raise exception 'FORBIDDEN'; end if;
 if not exists(select from classes where id=session_id and status='scheduled' and class_type='practilonga' and credit_cost=1 and end_time>now() and start_time<now()+interval '60 days') then raise exception 'WRONG_SESSION'; end if;
 select * into strict p from packages where code='COUPLE' and is_active for share;
 select * into strict s from studio_settings where id=1;
 select id into result from payments where user_id=buyer and partner_id=other and pair_class=session_id and pair_role=side and status='pending';
 if found then return result; end if;
 if exists(select from payments where status='pending' and user_id=buyer and (pair_class is not null or (plan_snapshot->>'one_time_only')::boolean))
   or exists(select from user_passes where pair_class=session_id and user_id in (buyer,other))
   or exists(select from attendance where class_id=session_id and user_id in (buyer,other))
   or exists(select from tt_pair_guests g join payments o on o.id=g.payment_id where g.linked_user in (buyer,other) and o.pair_class=session_id)
 then raise exception 'PAIR_CONFLICT'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,bank_id,account_no,account_name,plan_snapshot,partner_id,partner_code,pair_class,pair_role)
 values(buyer,p.id,p.price_vnd,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),s.bank_id,s.bank_account_no,s.bank_account_name,to_jsonb(p),other,case when match_code=upper(trim(partner)) then match_code end,session_id,side)
 returning id into result;
 return result;
end $$;
create or replace function public.tt_guest_order(guest_name text, guest_phone text, session_id uuid, side text) returns uuid
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare p packages; s studio_settings; nm text:=trim(guest_name); tel text:=nullif(regexp_replace(trim(guest_phone),'[ .-]','','g'),''); result uuid; buyer uuid:=auth.uid();
begin
 if coalesce(length(nm),0) not between 2 and 120 or nm ~ '[[:cntrl:]]' or tel !~ '^\+?[0-9]{9,15}$'
 or coalesce(side,'') not in ('leader','follower') then raise exception 'BAD_GUEST'; end if;
 perform id from profiles where id=buyer and role='student' for update;
 if not found then raise exception 'FORBIDDEN'; end if;
 if not exists(select from classes where id=session_id and status='scheduled' and class_type='practilonga' and credit_cost=1 and end_time>now() and start_time<now()+interval '60 days') then raise exception 'WRONG_SESSION'; end if;
 select * into strict p from packages where code='COUPLE' and is_active for share;
 select * into strict s from studio_settings where id=1;
 select o.id into result from payments o join tt_pair_guests g on g.payment_id=o.id where user_id=buyer and g.full_name=nm and g.phone is not distinct from tel and pair_class=session_id and pair_role=side and status='pending';
 if found then return result; end if;
 if exists(select from payments where status='pending' and user_id=buyer and (pair_class is not null or (plan_snapshot->>'one_time_only')::boolean))
   or exists(select from user_passes where pair_class=session_id and user_id=buyer)
   or exists(select from attendance where class_id=session_id and user_id=buyer)
   or exists(select from tt_pair_guests g join payments o on o.id=g.payment_id where g.linked_user=buyer and o.pair_class=session_id)
 then raise exception 'PAIR_CONFLICT'; end if;
 insert into payments(user_id,package_id,amount_vnd,transfer_code,bank_id,account_no,account_name,plan_snapshot,pair_class,pair_role)
 values(buyer,p.id,p.price_vnd,'TT'||upper(left(replace(gen_random_uuid()::text,'-',''),14)),s.bank_id,s.bank_account_no,s.bank_account_name,to_jsonb(p),session_id,side)
 returning id into result;
 insert into tt_pair_guests(payment_id,full_name,phone) values(result,nm,tel);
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
 if o.pair_class is not null then
  select (start_time at time zone 'Asia/Ho_Chi_Minh')::date into dt from classes where id=o.pair_class and end_time>now() and status='scheduled' and credit_cost=1;
  if dt is null or (select count(*) from profiles where id in(o.user_id,o.partner_id) and role='student')<>(case when o.partner_id is null then 1 else 2 end)
   or (o.partner_id is null and not exists(select from tt_pair_guests where payment_id=o.id))
   or exists(select from attendance where user_id in(o.user_id,o.partner_id) and class_id=o.pair_class)
   or exists(select from tt_pair_guests g join payments paid on paid.id=g.payment_id where g.linked_user in(o.user_id,o.partner_id) and paid.pair_class=o.pair_class)
   or exists(select from user_passes where user_id in(o.user_id,o.partner_id) and pair_class=o.pair_class)
   or exists(select from payments where status='pending' and user_id in(o.user_id,o.partner_id) and (plan_snapshot->>'one_time_only')::boolean)
  then raise exception 'PAIR_CONFLICT'; end if;
 end if;
 if (p.one_time_only or p.category='first_time') and (exists(select from user_passes where user_id=o.user_id) or exists(select from tt_pair_guests where linked_user=o.user_id)) then raise exception 'FIRST_ONLY'; end if;
 update payments set status='approved',bank_ref_code=reference,provider_id=provider,approved_at=now(),approved_by=reviewer,
 verification_mode=case when provider is null then 'manual_verified' else 'auto_verified' end where id=o.id;
 if o.pair_class is not null then
  insert into user_passes(user_id,package_id,payment_id,partner_payment,pair_class,pair_role,total_credits,remaining_credits,duration_days,starts_at,expires_at,status)
   values(o.user_id,p.id,o.id,null,o.pair_class,o.pair_role,1,1,1,dt,dt,'active');
  if o.partner_id is not null then
   insert into user_passes(user_id,package_id,payment_id,partner_payment,pair_class,pair_role,total_credits,remaining_credits,duration_days,starts_at,expires_at,status)
   values(o.partner_id,p.id,null,o.id,o.pair_class,case o.pair_role when 'leader' then 'follower' else 'leader' end,1,1,1,dt,dt,'active');
  end if;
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
 if exists(select from attendance where class_id=c.id and user_id=m.id)
 or exists(select from tt_pair_guests g join payments o on o.id=g.payment_id where g.linked_user=m.id and o.pair_class=c.id) then raise exception 'DUPLICATE_SCAN'; end if;
 select up.* into u from user_passes up join packages p on p.id=up.package_id
 where up.user_id=m.id and (up.pair_class is null or up.pair_class=c.id) and (up.status in ('pending_activation','active') or (up.status='frozen' and up.freeze_end<=today))
 and (up.expires_at is null or up.expires_at>=today)
 and (up.remaining_credits>=c.credit_cost or (up.remaining_credits is null and c.class_type='practilonga' and extract(isodow from today)=3))
 and (up.pair_class=c.id or not exists(select from user_passes pair where pair.user_id=m.id and pair.pair_class=c.id))
 order by up.pair_class is null,up.starts_at is null,up.remaining_credits is not null,up.expires_at,up.created_at limit 1 for update of up;
 if not found then raise exception 'NO_PASS'; end if;
 update user_passes set starts_at=coalesce(starts_at,today),expires_at=coalesce(expires_at,today+duration_days-1),
  remaining_credits=remaining_credits-c.credit_cost,status=case when remaining_credits=c.credit_cost then 'exhausted' else 'active' end where id=u.id;
 insert into attendance(user_id,class_id,checked_in_by,method,pass_id,credits_before,credits_after) values(m.id,c.id,auth.uid(),via,u.id,u.remaining_credits,u.remaining_credits-c.credit_cost);
 update profiles set last_attended_at=now(),total_attended=total_attended+1 where id=m.id;
 return m.full_name;
end $$;
-- Staff select only the people physically present. Lock the order before either seat.
create or replace function public.tt_pair_checkin(ticket uuid,session_id uuid,buyer_present boolean,partner_present boolean)
returns integer language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare o payments; actor text; m profiles; n integer:=0;
begin
 select role into actor from profiles where id=auth.uid() for no key update;
 if coalesce(actor,'') not in ('teacher','reception','admin') then raise exception 'FORBIDDEN'; end if;
 perform 1 from classes where id=session_id and status='scheduled' and credit_cost=1
 and (start_time at time zone 'Asia/Ho_Chi_Minh')::date=(now() at time zone 'Asia/Ho_Chi_Minh')::date
 and (actor<>'teacher' or teacher_id is null or teacher_id=auth.uid()) for share;
 if not found then raise exception 'WRONG_SESSION'; end if;
 select * into o from payments where id=ticket and pair_class=session_id and status='approved' for update;
 if not found then raise exception 'INVALID_PAYMENT'; end if;
 for m in select * from profiles where (id=o.user_id and buyer_present) or (id=o.partner_id and partner_present) order by id for update loop
  if exists(select from attendance where class_id=session_id and user_id=m.id) then continue; end if;
  if not exists(select from user_passes where user_id=m.id and pair_class=session_id and coalesce(payment_id,partner_payment)=ticket)
   then raise exception 'NO_PASS'; end if;
  perform tt_checkin(m.student_code,session_id,'manual');
  if not exists(select from attendance a join user_passes u on u.id=a.pass_id where a.class_id=session_id and a.user_id=m.id and coalesce(u.payment_id,u.partner_payment)=ticket)
   then raise exception 'NO_PASS'; end if;
  n:=n+1;
 end loop;
 if partner_present and o.partner_id is null then
  update tt_pair_guests set checked_at=now(),staff=auth.uid(),claim_code=upper(left(replace(gen_random_uuid()::text,'-',''),16))
   where payment_id=ticket and checked_at is null;
  if found then n:=n+1; end if;
 end if;
 if n=0 then raise exception 'DUPLICATE_SCAN'; end if;
 return n;
end $$;

create or replace function public.tt_guest_request(ticket uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update tt_pair_guests g set requested_at=coalesce(g.requested_at,now()) from payments o join classes c on c.id=o.pair_class
 join attendance a on a.class_id=c.id and a.user_id=o.user_id
 where o.id=ticket and g.payment_id=o.id and g.checked_at is null and o.status='approved' and o.user_id=auth.uid()
 and c.status='scheduled' and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
 if not found then raise exception 'WRONG_SESSION'; end if;
end $$;

-- Possession of a code only queues a request. An admin verifies identity before linking.
create or replace function public.tt_claim_guest(code text) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
begin
 update tt_pair_guests g set claimant=auth.uid() from payments o
 where g.payment_id=o.id and o.user_id<>auth.uid() and g.claim_code=upper(trim(code))
 and g.checked_at is not null and g.claimant is null and g.linked_user is null
 and exists(select from profiles where id=auth.uid() and role='student')
 and not exists(select from attendance where user_id=auth.uid() and class_id=o.pair_class);
 if not found then raise exception 'BAD_CLAIM'; end if;
end $$;

create or replace function public.tt_link_guest(ticket uuid,member uuid,accept boolean) returns void
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare cid uuid; arrived timestamptz;
begin
 perform 1 from profiles where id=auth.uid() and role='admin' for no key update;
 if not found then raise exception 'FORBIDDEN'; end if;
 select o.pair_class,g.checked_at into cid,arrived from tt_pair_guests g join payments o on o.id=g.payment_id
 where payment_id=ticket and claimant=member and linked_user is null and checked_at is not null for update of g;
 if not found then raise exception 'BAD_CLAIM'; end if;
 if accept then
  perform 1 from profiles where id=member and role='student' for update;
  if not found or exists(select from attendance where user_id=member and class_id=cid)
   or exists(select from tt_pair_guests g join payments o on o.id=g.payment_id where g.linked_user=member and o.pair_class=cid)
   or exists(select from user_passes where user_id=member and pair_class=cid) then raise exception 'PAIR_CONFLICT'; end if;
  update profiles set total_attended=total_attended+1,last_attended_at=greatest(last_attended_at,arrived) where id=member;
 end if;
 update tt_pair_guests set claimant=null,linked_user=case when accept then member end,verified_by=auth.uid(),verified_at=now(),
 claim_code=case when not accept then upper(left(replace(gen_random_uuid()::text,'-',''),16)) end where payment_id=ticket;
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
 (exists(select from user_passes where user_id=m.id) or exists(select from attendance where user_id=m.id) or exists(select from tt_pair_guests where linked_user=m.id))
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
   'pairs',(select jsonb_agg(jsonb_build_object(
    'id',o.id,'classId',c.id,'startsAt',c.start_time,'status',o.status,'side',o.pair_role,
    'buyer',b.full_name,'buyerCode',b.student_code,'buyerAt',a.checked_in_at,
    'guest',g.payment_id is not null,'partner',coalesce(g.full_name,case when o.status='approved' or me.role='admin' then sp.full_name end),
    'partnerAt',coalesce(g.checked_at,a2.checked_in_at),'requestedAt',g.requested_at,
    'claimCode',case when me.id=o.user_id and g.claimant is null then g.claim_code end,
    'claimant',case when me.role='admin' then g.claimant end,
    'linkedUser',case when me.role='admin' then g.linked_user end,
    'guestPhone',case when me.role='admin' then g.phone end
    ) order by c.start_time desc)
    from payments o join classes c on c.id=o.pair_class join profiles b on b.id=o.user_id
    left join profiles sp on sp.id=o.partner_id left join tt_pair_guests g on g.payment_id=o.id
    left join attendance a on a.class_id=c.id and a.user_id=b.id left join attendance a2 on a2.class_id=c.id and a2.user_id=sp.id
    where me.role='admin' or me.id=o.user_id or (o.status='approved' and c.status='scheduled'
      and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=today
      and (me.role='reception' or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id))))),
   'payments',(select jsonb_agg((to_jsonb(o)-'plan_snapshot')||jsonb_build_object('student_code',s.student_code,'student_name',s.full_name,
    'package_code',p.code,'package_name_vi',o.plan_snapshot->>'name_vi','package_name_en',o.plan_snapshot->>'name_en','reviewer',a.full_name,'pair_time',(select start_time from classes where id=o.pair_class),'discount',greatest(0,(o.plan_snapshot->>'price_vnd')::integer-o.amount_vnd)) order by o.created_at desc)
    from payments o join packages p on p.id=o.package_id join profiles s on s.id=o.user_id left join profiles a on a.id=o.approved_by
    where o.user_id=me.id or me.role='admin'),
   'attendanceLogs',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('class_title_vi',c.title_vi,'class_title_en',c.title_en,
    'student_code',s.student_code,'student_name',s.full_name,'teacher',t.full_name,'note_vi',coalesce(snapshot.plan_snapshot->>'name_vi',p.name_vi),'note_en',coalesce(snapshot.plan_snapshot->>'name_en',p.name_en)) order by l.checked_in_at desc)
    from attendance l join classes c on c.id=l.class_id join profiles s on s.id=l.user_id left join profiles t on t.id=l.checked_in_by
    left join user_passes u on u.id=l.pass_id left join packages p on p.id=u.package_id left join payments snapshot on snapshot.id=coalesce(u.payment_id,u.partner_payment)
    where l.user_id=me.id or me.role='admin' or (me.role='reception' and (c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=today) or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id))),'[]'::jsonb) || coalesce((select jsonb_agg(jsonb_build_object(
     'id',o.id,'class_id',c.id,'user_id',g.linked_user,'checked_in_at',g.checked_at,'teacher',t.full_name,'method','guest',
     'student_name',g.full_name,'student_code',coalesce(s.student_code,'Guest'),'class_title_vi',c.title_vi,'class_title_en',c.title_en,
     'note_vi','Vé đôi · Khách mời của '||b.full_name,'note_en','2 to Tango · Guest of '||b.full_name) order by g.checked_at desc)
     from tt_pair_guests g join payments o on o.id=g.payment_id join classes c on c.id=o.pair_class
     join profiles b on b.id=o.user_id left join profiles s on s.id=g.linked_user left join profiles t on t.id=g.staff
     where g.checked_at is not null and (g.linked_user=me.id or me.role='admin' or
       ((c.start_time at time zone 'Asia/Ho_Chi_Minh')::date=today and
       (me.role='reception' or (me.role='teacher' and (c.teacher_id is null or c.teacher_id=me.id)))))),'[]'::jsonb),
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
  (select coalesce(jsonb_agg(visits.entry order by visits.dt desc,visits.id),'[]') from (
    select a.checked_in_at dt,a.id,jsonb_build_array(round(extract(epoch from a.checked_in_at::timestamp)/86400+25569,7),
     s.student_code,s.full_name,c.title_vi,coalesce(o.plan_snapshot->>'name_vi',p.name_vi)||
     case when o.pair_class is null then '' else ' · Thành viên · Người đặt '||b.full_name end,
     a.credits_before,a.credits_after,case a.method when 'self' then 'Tự quét QR' when 'qr' then 'Quét thẻ' else 'Thủ công' end,r.full_name) entry
    from attendance a join profiles s on s.id=a.user_id join classes c on a.class_id=c.id left join profiles r on r.id=a.checked_in_by
    left join user_passes u on u.id=a.pass_id left join payments o on o.id=coalesce(u.payment_id,u.partner_payment)
    left join packages p on p.id=u.package_id left join profiles b on b.id=o.user_id
    union all
    select g.checked_at,o.id,jsonb_build_array(round(extract(epoch from g.checked_at::timestamp)/86400+25569,7),
     coalesce(s.student_code,'Guest'),g.full_name,c.title_vi,(o.plan_snapshot->>'name_vi')||' · Khách mời của '||b.full_name,1,0,'Khách mời',r.full_name)
    from tt_pair_guests g join payments o on g.payment_id=o.id join classes c on c.id=o.pair_class
    join profiles b on b.id=o.user_id join profiles r on r.id=g.staff left join profiles s on s.id=g.linked_user where g.checked_at is not null
   ) visits),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from u.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,coalesce(o.plan_snapshot->>'name_vi',p.name_vi),coalesce(u.total_credits::text,'Không hạn'),u.remaining_credits,u.expires_at-date '1899-12-30',case when u.remaining_credits=0 or u.status='exhausted' then 'Hết buổi' when u.expires_at<current_date then 'Hết hạn' when u.status='frozen' and u.freeze_end>current_date then 'Bảo lưu' when u.status='pending_activation' then 'Chờ buổi đầu' else 'Đang dùng' end) order by u.created_at desc,u.id),'[]') from user_passes u join profiles s on s.id=u.user_id join packages p on p.id=u.package_id left join payments o on o.id=coalesce(u.payment_id,u.partner_payment)),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from o.approved_at::timestamp)/86400+25569,7),s.student_code,o.plan_snapshot->>'name_vi',o.amount_vnd,case o.verification_mode when 'auto_verified' then 'Tự động' else 'Thủ công' end) order by o.approved_at desc,o.id),'[]') from payments o join profiles s on s.id=o.user_id where o.status='approved'),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from h.changed_at::timestamp)/86400+25569,7),r.full_name,s.full_name,s.student_code,h.old_role,h.new_role) order by h.changed_at desc,h.id),'[]') from tt_role_history h left join profiles s on s.id=h.member left join profiles r on r.id=h.actor)
 );
end $$;
revoke all on function public.tt_guest_order(text,text,uuid,text),public.tt_pair_checkin(uuid,uuid,boolean,boolean),public.tt_guest_request(uuid),public.tt_claim_guest(text),public.tt_link_guest(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.tt_guest_order(text,text,uuid,text),public.tt_pair_checkin(uuid,uuid,boolean,boolean),public.tt_guest_request(uuid),public.tt_claim_guest(text),public.tt_link_guest(uuid,uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
