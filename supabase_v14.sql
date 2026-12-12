-- BeforeExams v14: saving for offline is counted, and so are question-of-the-day answers.
-- Adds 'offline_saved' (one per subject or paper saved), 'offline_files' (files saved), 'qotd_right' and 'qotd_wrong'
-- to the activity counts, an offline saves column on the daily numbers, and 'Saved offline' for each student.
-- Visits and actions made with no internet now wait on the device and are sent when it is back online (site side, no change here).
-- Paste into Supabase > SQL Editor and press Run. Safe to run more than once.

create or replace function public.be_log_action(action text, amount int default 1) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not (action in ('question_answered', 'practice_finished', 'mock_started', 'mock_marked', 'worksheet_made', 'pdf_downloaded', 'paper_opened',
                     'offline_saved', 'offline_files', 'qotd_right', 'qotd_wrong')
          or action ~ '^ans:(right|wrong):[a-z-]{2,16}(:[0-9a-f]{8})?$') then return; end if;
  if amount is null or amount < 1 or amount > 100 then return; end if;
  insert into public.site_actions (day, kind, n) values (d, action, amount)
  on conflict (day, kind) do update set n = public.site_actions.n + excluded.n;
  if auth.uid() is not null and action !~ '^ans:' then
    insert into public.user_activity (user_id, day, kind, n) values (auth.uid(), d, action, amount)
    on conflict (user_id, day, kind) do update set n = public.user_activity.n + excluded.n;
  end if;
end $$;

create or replace function public.be_admin_daily() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare first date := (select min(day) from public.site_stats);
declare today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  if first is null then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'day', d,
      'visits', coalesce((select visits from public.site_stats s where s.day = d), 0),
      'visitors', coalesce((select visitors from public.site_stats s where s.day = d), 0),
      'signups', (select count(*) from auth.users u where (u.created_at at time zone 'Asia/Tashkent')::date = d and u.email_confirmed_at is not null),
      'questions', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'question_answered'), 0),
      'mocks', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'mock_started'), 0),
      'worksheets', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'worksheet_made'), 0),
      'downloads', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'pdf_downloaded'), 0),
      'papers', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'paper_opened'), 0),
      'saves', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'offline_saved'), 0)
    ) order by d), '[]'::jsonb)
    from generate_series(first, today, interval '1 day') g(x) cross join lateral (select g.x::date as d) y);
end $$;

create or replace function public.be_admin_user_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((
    select jsonb_agg(r order by (r ->> 'score')::bigint desc) from (
      select jsonb_build_object(
        'email', u.email,
        'name', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
        'joined', u.created_at,
        'visits', coalesce(sum(a.n) filter (where a.kind = 'visit'), 0),
        'days', count(distinct a.day),
        'week', count(distinct a.day) filter (where a.day > today - 7),
        'last', max(a.day),
        'questions', coalesce(sum(a.n) filter (where a.kind = 'question_answered'), 0),
        'practices', coalesce(sum(a.n) filter (where a.kind = 'practice_finished'), 0),
        'mocks', coalesce(sum(a.n) filter (where a.kind in ('mock_started')), 0),
        'papers', coalesce(sum(a.n) filter (where a.kind = 'paper_opened'), 0),
        'downloads', coalesce(sum(a.n) filter (where a.kind = 'pdf_downloaded'), 0),
        'worksheets', coalesce(sum(a.n) filter (where a.kind = 'worksheet_made'), 0),
        'saves', coalesce(sum(a.n) filter (where a.kind = 'offline_saved'), 0),
        'score', coalesce(sum(a.n) filter (where a.kind <> 'offline_files'), 0) + 3 * count(distinct a.day)
      ) as r
      from auth.users u left join public.user_activity a on a.user_id = u.id
      group by u.id, u.email, u.raw_user_meta_data, u.created_at
    ) x
  ), '[]'::jsonb);
end $$;

grant execute on function public.be_log_action(text, int) to anon, authenticated;
grant execute on function public.be_admin_daily() to authenticated;
grant execute on function public.be_admin_user_stats() to authenticated;

-- One-off: about 100 visits and 20 visitors made with no internet before 3.41 were never counted.
-- Added to today's numbers once; the be_adjustments row stops a second run from adding them again.
create table if not exists public.be_adjustments (name text primary key, done_at timestamptz not null default now());
alter table public.be_adjustments enable row level security;
do $$
declare d date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not exists (select 1 from public.be_adjustments where name = 'offline-visits-before-3.41') then
    insert into public.site_stats (day, visits, visitors) values (d, 100, 20)
    on conflict (day) do update set visits = public.site_stats.visits + 100, visitors = public.site_stats.visitors + 20;
    insert into public.be_adjustments (name) values ('offline-visits-before-3.41');
  end if;
end $$;
