-- Dashboard data only. No account credentials, payment references, QR tokens or contact lists.
begin;
create table if not exists public.tt_sheet_access (
 singleton boolean primary key default true check(singleton), fingerprint bytea not null,
 owner_id uuid not null references public.profiles(id) on delete cascade
);
alter table public.tt_sheet_access enable row level security;
revoke all on public.tt_sheet_access from public,anon,authenticated;
create or replace function public.tt_sheet_connect(enabled boolean) returns text
language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare secret text;
begin
 if not exists(select from profiles where id=auth.uid() and role='admin') then raise exception 'FORBIDDEN'; end if;
 if enabled then
  secret:=gen_random_uuid()::text||gen_random_uuid()::text;
  insert into tt_sheet_access(fingerprint,owner_id) values(sha256(convert_to(secret,'UTF8')),auth.uid())
  on conflict(singleton) do update set fingerprint=excluded.fingerprint,owner_id=excluded.owner_id;
 else
  delete from tt_sheet_access;
 end if;
 return secret;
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
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from a.checked_in_at::timestamp)/86400+25569,7),s.student_code,s.full_name,c.title_vi,coalesce(o.plan_snapshot->>'name_vi',p.name_vi),a.credits_before,a.credits_after,case a.method when 'self' then 'Tự quét QR' when 'qr' then 'Quét thẻ' else 'Thủ công' end,r.full_name) order by a.checked_in_at desc,a.id),'[]') from attendance a join profiles s on s.id=a.user_id join classes c on a.class_id=c.id left join profiles r on r.id=a.checked_in_by left join user_passes u on u.id=a.pass_id left join payments o on o.id=u.payment_id left join packages p on p.id=u.package_id),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from u.created_at::timestamp)/86400+25569,7),s.student_code,s.full_name,coalesce(o.plan_snapshot->>'name_vi',p.name_vi),coalesce(u.total_credits::text,'Không hạn'),u.remaining_credits,u.expires_at-date '1899-12-30',case when u.remaining_credits=0 or u.status='exhausted' then 'Hết buổi' when u.expires_at<current_date then 'Hết hạn' when u.status='frozen' and u.freeze_end>current_date then 'Bảo lưu' when u.status='pending_activation' then 'Chờ buổi đầu' else 'Đang dùng' end) order by u.created_at desc,u.id),'[]') from user_passes u join profiles s on s.id=u.user_id join packages p on p.id=u.package_id left join payments o on o.id=u.payment_id),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from o.approved_at::timestamp)/86400+25569,7),s.student_code,o.plan_snapshot->>'name_vi',o.amount_vnd,case o.verification_mode when 'auto_verified' then 'Tự động' else 'Thủ công' end) order by o.approved_at desc,o.id),'[]') from payments o join profiles s on s.id=o.user_id where o.status='approved'),
  (select coalesce(jsonb_agg(jsonb_build_array(round(extract(epoch from h.changed_at::timestamp)/86400+25569,7),r.full_name,s.full_name,s.student_code,h.old_role,h.new_role) order by h.changed_at desc,h.id),'[]') from tt_role_history h left join profiles s on s.id=h.member left join profiles r on r.id=h.actor)
 );
end $$;
revoke execute on function public.tt_sheet_connect(boolean), public.tt_sheet_data(text) from public,anon,authenticated;
grant execute on function public.tt_sheet_connect(boolean) to authenticated;
grant execute on function public.tt_sheet_data(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
