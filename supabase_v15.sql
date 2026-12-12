-- BeforeExams v15: count how often students share BeforeExams with a friend.
-- Adds 'site_shared' (the share card after a good practice round: Share, WhatsApp or Copy link) to the activity counts.
-- Counts only, like every other action: no names, no emails, nothing about who they shared with.
-- No new tables or columns, so no new row-level-security policies are needed.
-- Paste into Supabase > SQL Editor and press Run. Safe to run more than once.

create or replace function public.be_log_action(action text, amount int default 1) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if not (action in ('question_answered', 'practice_finished', 'mock_started', 'mock_marked', 'worksheet_made', 'pdf_downloaded', 'paper_opened',
                     'offline_saved', 'offline_files', 'qotd_right', 'qotd_wrong', 'site_shared')
          or action ~ '^ans:(right|wrong):[a-z-]{2,16}(:[0-9a-f]{8})?$') then return; end if;
  if amount is null or amount < 1 or amount > 100 then return; end if;
  insert into public.site_actions (day, kind, n) values (d, action, amount)
  on conflict (day, kind) do update set n = public.site_actions.n + excluded.n;
  if auth.uid() is not null and action !~ '^ans:' then
    insert into public.user_activity (user_id, day, kind, n) values (auth.uid(), d, action, amount)
    on conflict (user_id, day, kind) do update set n = public.user_activity.n + excluded.n;
  end if;
end $$;

grant execute on function public.be_log_action(text, int) to anon, authenticated;
