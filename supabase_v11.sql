-- BeforeExams v11: tell students when the mistake they reported has been fixed.
-- Paste into Supabase > SQL Editor and press Run, once. Safe to run again.
-- Reports stay anonymous: the student's browser makes a random code (ticket) for each report and keeps it;
-- only a browser holding that code can ask how the report went. Nothing links a report to an account.

alter table public.reports add column if not exists ticket uuid;
alter table public.reports add column if not exists done_at timestamptz;
alter table public.reports add column if not exists outcome text;   -- 'fixed' or 'fine' (checked, nothing was wrong)
alter table public.reports add column if not exists reply text;     -- optional short note to the student
create unique index if not exists reports_ticket_key on public.reports (ticket) where ticket is not null;

-- 1. Sending a report, now with the browser's ticket. The old version without a ticket stays for old cached copies of the site.
create or replace function public.be_report(item text, item_title text, report_kind text, q text, msg text, ticket uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where created_at > now() - interval '1 day') >= 300 then
    raise exception 'too many reports today';
  end if;
  insert into public.reports (item_id, title, kind, question, note, ticket)
  values (left(item, 20), left(item_title, 200), left(report_kind, 40), left(q, 20), left(msg, 500), ticket)
  on conflict do nothing;
end $$;

-- 2. How did my reports go? Only for tickets the browser already holds (at most 50 at once).
create or replace function public.be_report_status(tickets uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  return coalesce((select jsonb_agg(jsonb_build_object('t', r.ticket, 'done', r.done, 'outcome', r.outcome, 'reply', r.reply, 'at', r.done_at))
    from public.reports r where r.ticket = any (tickets[1:50])), '[]'::jsonb);
end $$;

-- 3. The admin page: the list no longer sends tickets, and closing a report can say how it went.
create or replace function public.be_admin_reports() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc)
    from (select id, created_at, item_id, title, kind, question, note from public.reports where not done order by created_at desc limit 100) r), '[]'::jsonb);
end $$;

drop function if exists public.be_report_done(bigint);
create or replace function public.be_report_done(report bigint, how text default 'fixed', reply_text text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.be_is_admin() then raise exception 'not allowed'; end if;
  update public.reports set done = true, done_at = now(),
    outcome = case when how = 'fine' then 'fine' else 'fixed' end,
    reply = left(nullif(btrim(coalesce(reply_text, '')), ''), 300)
  where id = report;
end $$;

revoke all on function public.be_report(text, text, text, text, text, uuid) from public;
revoke all on function public.be_report_status(uuid[]) from public;
revoke all on function public.be_admin_reports() from public;
revoke all on function public.be_report_done(bigint, text, text) from public;
grant execute on function public.be_report(text, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.be_report_status(uuid[]) to anon, authenticated;
grant execute on function public.be_admin_reports() to authenticated;
grant execute on function public.be_report_done(bigint, text, text) to authenticated;
