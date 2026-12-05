-- BeforeExams v9: searches that found nothing, and the optional "about you" answers, for the admin page.
-- Paste into Supabase > SQL Editor and press Run, once. Safe to run again.
-- Nothing here is personal: search words are cut to plain letters and numbers and counted per day;
-- the "about you" answers stay on each student's own account (they can change or clear them) and the admin page only sees totals.

-- 1. Searches with no results: one row per day and search words.
create table if not exists public.site_search_misses (
  day date not null,
  q text not null check (length(q) between 3 and 60),
  n bigint not null default 0,
  primary key (day, q)
);
alter table public.site_search_misses enable row level security;   -- no policies: only the functions below touch it

create or replace function public.be_log_search_miss(q text) returns void
language plpgsql security definer set search_path = '' as $$
declare clean text := btrim(regexp_replace(lower(coalesce(q, '')), '[^a-z0-9 ]+', ' ', 'g'));
begin
  clean := regexp_replace(clean, '\s+', ' ', 'g');
  if length(clean) < 3 or length(clean) > 60 then return; end if;
  if clean ~ '[0-9]{7,}' then return; end if;   -- long digit runs could be a phone number: never stored
  insert into public.site_search_misses (day, q, n) values ((now() at time zone 'Asia/Tashkent')::date, clean, 1)
  on conflict (day, q) do update set n = public.site_search_misses.n + 1;
end $$;

create or replace function public.be_admin_search_misses() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('q', q, 'n', s, 'last', last) order by s desc, last desc)
    from (select q, sum(n) s, max(day) last from public.site_search_misses where day > today - 30 group by q order by sum(n) desc, max(day) desc limit 40) t), '[]'::jsonb);
end $$;

-- 2. "About you": totals of the optional answers students gave (user_metadata.be_about). Totals only, never who said what.
create or replace function public.be_admin_about() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'asked', (select count(*) from auth.users where raw_user_meta_data ? 'be_about'),
    'uni', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'uni' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'uni', '') <> '' group by 1) t),
    'year', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'year' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'year', '') <> '' group by 1) t),
    'found', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'found' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'found', '') <> '' group by 1) t),
    -- schools and cities: only names given by 2 or more students, so one student can never be picked out
    'school', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select initcap(lower(btrim(raw_user_meta_data->'be_about'->>'school'))) v, count(*) c from auth.users where coalesce(btrim(raw_user_meta_data->'be_about'->>'school'), '') <> '' group by 1 having count(*) >= 2 order by 2 desc limit 30) t)
  );
end $$;

revoke all on function public.be_log_search_miss(text) from public;
revoke all on function public.be_admin_search_misses() from public;
revoke all on function public.be_admin_about() from public;
grant execute on function public.be_log_search_miss(text) to anon, authenticated;
grant execute on function public.be_admin_search_misses() to authenticated;
grant execute on function public.be_admin_about() to authenticated;
