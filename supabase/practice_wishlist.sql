-- ============================================================================
-- Ta.Tango — Wednesday Practilonga
-- Community Music & Technique Wishlist (Live Supabase Table + Safe RPCs)
-- ============================================================================

create table if not exists public.practice_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('music', 'technique')),
  title text not null,
  note text not null default '',
  link text,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  votes integer not null default 1 check (votes >= 0),
  scheduled boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.practice_requests enable row level security;

grant usage on schema public to anon, authenticated;
grant select on public.practice_requests to anon, authenticated;

drop policy if exists "Public read practice requests" on public.practice_requests;
create policy "Public read practice requests"
  on public.practice_requests for select
  using (true);

-- 1. Safe RPC to add a request (available to signed-in dancers & visitors)
create or replace function public.tt_add_practice_request(
  p_kind text,
  p_title text,
  p_note text default '',
  p_link text default null,
  p_author_name text default 'Học viên Ta.Tango'
)
returns public.practice_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.practice_requests;
  v_title text := left(trim(coalesce(p_title, '')), 140);
  v_note text := left(trim(coalesce(p_note, '')), 300);
  v_link text := nullif(left(trim(coalesce(p_link, '')), 300), '');
  v_author text := left(trim(coalesce(nullif(p_author_name, ''), 'Học viên Ta.Tango')), 80);
begin
  if p_kind not in ('music', 'technique') then
    raise exception 'INVALID_KIND';
  end if;
  if length(v_title) < 2 then
    raise exception 'INVALID_TITLE';
  end if;

  insert into public.practice_requests (kind, title, note, link, author_id, author_name, votes)
  values (p_kind, v_title, v_note, v_link, auth.uid(), v_author, 1)
  returning * into v_row;

  return v_row;
end;
$$;

-- 2. Safe RPC to toggle a heart vote (+1 or -1)
create or replace function public.tt_vote_practice_request(
  p_id uuid,
  p_delta integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_step integer := case when p_delta >= 0 then 1 else -1 end;
  v_votes integer;
begin
  update public.practice_requests
  set votes = greatest(0, votes + v_step)
  where id = p_id
  returning votes into v_votes;

  return coalesce(v_votes, 0);
end;
$$;

-- 3. Staff-only RPC (teacher / admin) to schedule a request for next Wednesday
create or replace function public.tt_schedule_practice_request(
  p_id uuid,
  p_scheduled boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('teacher', 'admin') then
    raise exception 'FORBIDDEN';
  end if;

  update public.practice_requests
  set scheduled = p_scheduled
  where id = p_id;

  return p_scheduled;
end;
$$;

grant execute on function public.tt_add_practice_request(text, text, text, text, text) to anon, authenticated;
grant execute on function public.tt_vote_practice_request(uuid, integer) to anon, authenticated;
grant execute on function public.tt_schedule_practice_request(uuid, boolean) to authenticated;

-- Seed 3 initial community items only if table is empty
insert into public.practice_requests (kind, title, note, author_name, votes, scheduled)
select * from (values
  ('technique', 'Ocho Cortado & chuyển nhịp chậm (Pausa)', 'Muốn luyện chuyển trọng tâm mượt hơn ở đoạn nhạc chậm của Di Sarli.', 'Minh Anh', 9, true),
  ('music', 'Carlos Di Sarli — Bahía Blanca', 'Tập bước đi (Walk) và dừng đúng câu nhạc.', 'David Trần', 7, false),
  ('technique', 'Giro / Molinete trong Close Embrace', 'Giữ khung ôm ổn định khi xoay vòng trên sàn đông.', 'Claire M.', 5, false)
) as v(kind, title, note, author_name, votes, scheduled)
where not exists (select 1 from public.practice_requests limit 1);
