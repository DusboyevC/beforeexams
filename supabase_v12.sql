-- BeforeExams v12: practice rounds saved as they go, so a student can continue on any device.
-- Adds the 'session' kind to user_marks. Safe to run more than once.
alter table public.user_marks drop constraint if exists user_marks_kind_check;
alter table public.user_marks add constraint user_marks_kind_check check (kind in ('done', 'star', 'wrong', 'day', 'session'));
