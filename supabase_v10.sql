-- BeforeExams v10: stricter privacy for the "about you" totals, and an opt-in research view.
-- Paste into Supabase > SQL Editor and press Run, once. Safe to run again. Run supabase_v9.sql first.
--
-- 1. Schools and cities now show only when 5 or more students named the same one (was 2), so nobody can be picked out.
-- 2. Research: only students who ticked "Use my practice anonymously to study whether practice helps" on their account
--    (user_metadata.be_research = true) are included. The admin page gets totals only, no names, emails or ids,
--    and nothing at all until at least 5 students have said yes.

create or replace function public.be_admin_about() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'asked', (select count(*) from auth.users where raw_user_meta_data ? 'be_about'),
    'uni', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'uni' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'uni', '') <> '' group by 1) t),
    'year', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'year' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'year', '') <> '' group by 1) t),
    'found', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select raw_user_meta_data->'be_about'->>'found' v, count(*) c from auth.users where coalesce(raw_user_meta_data->'be_about'->>'found', '') <> '' group by 1) t),
    'school', (select coalesce(jsonb_object_agg(v, c), '{}'::jsonb) from (select initcap(lower(btrim(raw_user_meta_data->'be_about'->>'school'))) v, count(*) c from auth.users where coalesce(btrim(raw_user_meta_data->'be_about'->>'school'), '') <> '' group by 1 having count(*) >= 5 order by 2 desc limit 30) t)
  );
end $$;

-- Does practice help? For each student who said yes and has at least 4 scores: the average of their first 3 scores
-- against their last 3 (percent of marks). Only the totals leave the database.
create or replace function public.be_admin_research() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare opted bigint; res jsonb;
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  opted := (select count(*) from auth.users where raw_user_meta_data->>'be_research' = 'true');
  if opted < 5 then return jsonb_build_object('opted', opted, 'enough', false); end if;
  res := (with s as (
      select sc.user_id, 100.0 * sc.marks / sc.total as pct,
             row_number() over (partition by sc.user_id order by sc.taken_on, sc.created_at) as k,
             count(*) over (partition by sc.user_id) as n
      from public.scores sc join auth.users u on u.id = sc.user_id
      where u.raw_user_meta_data->>'be_research' = 'true'
    ), per as (
      select user_id, max(n) as n,
             avg(pct) filter (where k <= 3) as first3,
             avg(pct) filter (where k > n - 3) as last3
      from s where n >= 4 group by user_id
    )
    select jsonb_build_object(
      'opted', opted, 'enough', (select count(*) from per) >= 5,
      'students', (select count(*) from per),
      'improved', (select count(*) from per where last3 - first3 > 2),
      'same', (select count(*) from per where abs(last3 - first3) <= 2),
      'worse', (select count(*) from per where first3 - last3 > 2),
      'first', (select round(avg(first3), 1) from per),
      'last', (select round(avg(last3), 1) from per),
      'change', (select round(avg(last3 - first3), 1) from per),
      'median_change', (select round((percentile_cont(0.5) within group (order by last3 - first3))::numeric, 1) from per),
      'scores', (select round(avg(n), 1) from per)
    ));
  -- fewer than 5 students with enough scores: say how many, show no averages
  if (res->>'students')::int < 5 then return jsonb_build_object('opted', opted, 'enough', false, 'students', res->'students'); end if;
  return res;
end $$;

revoke all on function public.be_admin_about() from public;
revoke all on function public.be_admin_research() from public;
grant execute on function public.be_admin_about() to authenticated;
grant execute on function public.be_admin_research() to authenticated;
