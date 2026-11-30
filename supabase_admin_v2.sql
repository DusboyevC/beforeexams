-- BeforeExams, part 2: admin students list and activity counts, plus saved marks for students (years done,
-- starred questions, answers to retry). Paste into Supabase > SQL Editor and press Run. Safe to run again.
create or replace function public.be_admin_users() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'email', u.email,
      'name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
      'joined', u.created_at,
      'confirmed', u.email_confirmed_at is not null,
      'last_seen', u.last_sign_in_at,
      'level', p.level,
      'subjects', coalesce(to_jsonb(p.subjects), '[]'::jsonb)
    ) order by u.created_at desc)
    from auth.users u left join public.profiles p on p.id = u.id
  ), '[]'::jsonb);
end $$;

revoke all on function public.be_admin_users() from public;
grant execute on function public.be_admin_users() to authenticated;

-- What students do on the site, counted per day: questions answered, mocks, worksheets, downloads.
-- Counts only (no names or emails). Anyone can add to a count; only admins can read them.
create table if not exists public.site_actions (
  day date not null,
  kind text not null,
  n bigint not null default 0,
  primary key (day, kind)
);
alter table public.site_actions enable row level security;   -- no policies: only the functions below touch it

create or replace function public.be_log_action(action text, amount int default 1) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if action not in ('question_answered', 'practice_finished', 'mock_started', 'mock_marked', 'worksheet_made', 'pdf_downloaded', 'paper_opened') then return; end if;
  if amount is null or amount < 1 or amount > 100 then return; end if;   -- one call never adds more than 100
  insert into public.site_actions (day, kind, n) values ((now() at time zone 'Asia/Tashkent')::date, action, amount)
  on conflict (day, kind) do update set n = public.site_actions.n + excluded.n;
end $$;

create or replace function public.be_admin_actions() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'total', (select coalesce(jsonb_object_agg(kind, s), '{}'::jsonb) from (select kind, sum(n) s from public.site_actions group by kind) t),
    'week', (select coalesce(jsonb_object_agg(kind, s), '{}'::jsonb) from (select kind, sum(n) s from public.site_actions where day > today - 7 group by kind) t),
    'first_day', (select min(day) from public.site_actions)
  );
end $$;

revoke all on function public.be_log_action(text, int) from public;
revoke all on function public.be_admin_actions() from public;
grant execute on function public.be_log_action(text, int) to anon, authenticated;
grant execute on function public.be_admin_actions() to authenticated;

-- Saved marks for each student: years ticked as done, starred questions and multiple choice answers to retry.
-- Each student can only see and change their own rows.
create table if not exists public.user_marks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('done', 'star', 'wrong')),
  key text not null check (length(key) <= 200),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
alter table public.user_marks enable row level security;
drop policy if exists "own marks" on public.user_marks;
create policy "own marks" on public.user_marks for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.user_marks to authenticated;
