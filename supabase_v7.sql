-- BeforeExams, part 7: activity per student and the busiest times.
-- Paste into Supabase > SQL Editor and press Run. Safe to run again.
-- Signed-in students: their visits and actions are now also counted against their account (counts per day, nothing else).
-- Everyone: the hour of each visit (Tashkent time) is counted, for "busiest hour" and "busiest weekday".

-- 1. Per-student counts: one row per student, day and kind of action.
create table if not exists public.user_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null,
  n bigint not null default 0,
  primary key (user_id, day, kind)
);
alter table public.user_activity enable row level security;   -- no policies: only the functions below touch it

-- 2. Visits per hour of the day.
create table if not exists public.site_hours (
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  n bigint not null default 0,
  primary key (day, hour)
);
alter table public.site_hours enable row level security;

-- 3. Visits: the daily total as before, plus the hour, plus the student's own count when signed in.
create or replace function public.be_log_visit(new_visitor boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t timestamp := now() at time zone 'Asia/Tashkent';
begin
  insert into public.site_stats (day, visits, visitors)
  values (t::date, 1, case when new_visitor then 1 else 0 end)
  on conflict (day) do update set visits = public.site_stats.visits + 1, visitors = public.site_stats.visitors + excluded.visitors;
  insert into public.site_hours (day, hour, n) values (t::date, extract(hour from t)::smallint, 1)
  on conflict (day, hour) do update set n = public.site_hours.n + 1;
  if auth.uid() is not null then
    insert into public.user_activity (user_id, day, kind, n) values (auth.uid(), t::date, 'visit', 1)
    on conflict (user_id, day, kind) do update set n = public.user_activity.n + 1;
  end if;
end $$;

-- 4. Actions: the site-wide count as before, plus the student's own count when signed in.
create or replace function public.be_log_action(action text, amount int default 1) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not (action in ('question_answered', 'practice_finished', 'mock_started', 'mock_marked', 'worksheet_made', 'pdf_downloaded', 'paper_opened')
          or action ~ '^ans:(right|wrong):[a-z-]{2,16}(:[0-9a-f]{8})?$') then return; end if;
  if amount is null or amount < 1 or amount > 100 then return; end if;
  insert into public.site_actions (day, kind, n) values (d, action, amount)
  on conflict (day, kind) do update set n = public.site_actions.n + excluded.n;
  if auth.uid() is not null and action !~ '^ans:' then
    insert into public.user_activity (user_id, day, kind, n) values (auth.uid(), d, action, amount)
    on conflict (user_id, day, kind) do update set n = public.user_activity.n + excluded.n;
  end if;
end $$;

-- 5. For the admin page: every student with their totals, most active first.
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
        'score', coalesce(sum(a.n), 0) + 3 * count(distinct a.day)
      ) as r
      from auth.users u left join public.user_activity a on a.user_id = u.id
      group by u.id, u.email, u.raw_user_meta_data, u.created_at
    ) x
  ), '[]'::jsonb);
end $$;

-- 6. For the admin page: record day, week and month, and the busiest hours and weekdays.
create or replace function public.be_admin_peaks() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'day', (select jsonb_build_object('when', day, 'visits', visits) from public.site_stats order by visits desc, day desc limit 1),
    'week', (select jsonb_build_object('when', w, 'visits', v) from (select date_trunc('week', day)::date w, sum(visits) v from public.site_stats group by 1) x order by v desc, w desc limit 1),
    'month', (select jsonb_build_object('when', m, 'visits', v) from (select date_trunc('month', day)::date m, sum(visits) v from public.site_stats group by 1) x order by v desc, m desc limit 1),
    'weekdays', (select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'visits', v) order by dow), '[]'::jsonb)
                 from (select extract(isodow from day)::int dow, sum(visits) v from public.site_stats group by 1) x),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', hour, 'visits', v) order by hour), '[]'::jsonb)
              from (select hour, sum(n) v from public.site_hours group by 1) x),
    'hours_since', (select min(day) from public.site_hours)
  );
end $$;

revoke all on function public.be_admin_user_stats() from public;
revoke all on function public.be_admin_peaks() from public;
grant execute on function public.be_admin_user_stats() to authenticated;
grant execute on function public.be_admin_peaks() to authenticated;
grant execute on function public.be_log_visit(boolean) to anon, authenticated;
grant execute on function public.be_log_action(text, int) to anon, authenticated;
