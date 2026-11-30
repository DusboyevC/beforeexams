-- BeforeExams, part 4: growth history, returning students, subjects with accuracy, and rough location.
-- Paste into Supabase > SQL Editor and press Run. Safe to run again. Only counts are stored: no names, emails or IP addresses.

-- 1. Answers by subject and topic: be_log_action now also takes "ans:right:<subject>" and "ans:wrong:<subject>:<topic id>".
create or replace function public.be_log_action(action text, amount int default 1) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (action in ('question_answered', 'practice_finished', 'mock_started', 'mock_marked', 'worksheet_made', 'pdf_downloaded', 'paper_opened')
          or action ~ '^ans:(right|wrong):[a-z-]{2,16}(:[0-9a-f]{8})?$') then return; end if;
  if amount is null or amount < 1 or amount > 100 then return; end if;
  insert into public.site_actions (day, kind, n) values ((now() at time zone 'Asia/Tashkent')::date, action, amount)
  on conflict (day, kind) do update set n = public.site_actions.n + excluded.n;
end $$;

-- 2. Rough location: the browser's time zone (for example Asia/Tashkent) and the country part of its language, per day.
create table if not exists public.site_places (
  day date not null,
  place text not null,
  n bigint not null default 0,
  primary key (day, place)
);
alter table public.site_places enable row level security;
create or replace function public.be_log_place(place text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if be_log_place.place is null or be_log_place.place !~ '^[A-Za-z_/+-]{2,40}( [A-Z]{2})?$' then return; end if;
  insert into public.site_places (day, place, n) values ((now() at time zone 'Asia/Tashkent')::date, be_log_place.place, 1)
  on conflict (day, place) do update set n = public.site_places.n + 1;
end $$;

-- 3. Everything per day since the first visit, for the growth chart and the CSV backup.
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
      'papers', coalesce((select sum(n) from public.site_actions a where a.day = d and a.kind = 'paper_opened'), 0)
    ) order by d), '[]'::jsonb)
    from generate_series(first, today, interval '1 day') g(x) cross join lateral (select g.x::date as d) y);
end $$;

-- 4. Returning students: days used come from the Activity squares (user_marks kind 'day') and logged scores.
create or replace function public.be_admin_retention() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return (with days as (
      select user_id, key::date as d from public.user_marks where kind = 'day' and key ~ '^\d{4}-\d{2}-\d{2}$'
      union select user_id, taken_on from public.scores
    ), per as (select user_id, count(distinct d) as n, max(d) as last from days group by user_id)
    select jsonb_build_object(
      'active7', (select count(*) from per where last > today - 7),
      'active30', (select count(*) from per where last > today - 30),
      'returning', (select count(*) from per where n >= 2),
      'loyal', (select count(*) from per where n >= 5),
      'tracked', (select count(*) from per)
    ));
end $$;

-- 5. Questions and accuracy by subject and topic, and visits by place.
create or replace function public.be_admin_breakdown() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'answers', (select coalesce(jsonb_object_agg(kind, s), '{}'::jsonb) from (select kind, sum(n) s from public.site_actions where kind like 'ans:%' group by kind) t),
    'places', (select coalesce(jsonb_object_agg(place, s), '{}'::jsonb) from (select place, sum(n) s from public.site_places group by place) t)
  );
end $$;

revoke all on function public.be_log_place(text) from public;
revoke all on function public.be_admin_daily() from public;
revoke all on function public.be_admin_retention() from public;
revoke all on function public.be_admin_breakdown() from public;
grant execute on function public.be_log_place(text) to anon, authenticated;
grant execute on function public.be_admin_daily() to authenticated;
grant execute on function public.be_admin_retention() to authenticated;
grant execute on function public.be_admin_breakdown() to authenticated;
