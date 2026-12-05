-- BeforeExams v8: public milestone counts for the home page ("100+ students", "2,000+ visits").
-- Paste into Supabase > SQL Editor and press Run, once. Safe to run again.
-- Anyone can call it, but it only gives rounded-down milestones, never exact numbers, and nothing until a milestone is reached
-- (100 students, 2,000 visits). Students go up in steps of 100, visits in steps of 500. No names, emails or other personal details.
create or replace function public.be_public_counts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s bigint := (select count(*) from auth.users);
  v bigint := (select coalesce(sum(visits), 0) from public.site_stats);
begin
  return jsonb_build_object(
    -- students: every 100 (100+, 200+, 300+ ...) up to 20,000+, then every 1,000
    'students', case when s < 100 then null
                     when s <= 20000 then (s / 100) * 100
                     else (s / 1000) * 1000 end,
    -- visits: every 500 from 2,000 (2,000+, 2,500+, 3,000+ ...)
    'visits',   case when v < 2000 then null
                     else (v / 500) * 500 end);
end $$;
revoke all on function public.be_public_counts() from public;
grant execute on function public.be_public_counts() to anon, authenticated;
