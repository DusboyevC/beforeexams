-- BeforeExams v13: student or teacher, and IGCSE / AS / A Level, asked once after sign-up.
-- Paste into Supabase > SQL Editor and press Run, once.

-- 1. two new profile columns
alter table public.profiles add column if not exists role text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student', 'teacher'));

alter table public.profiles add column if not exists stage text;   -- 'ig' IGCSE, 'as' AS Level, 'al' A Level
alter table public.profiles drop constraint if exists profiles_stage_check;
alter table public.profiles add constraint profiles_stage_check check (stage in ('ig', 'as', 'al'));

-- 2. the three teachers who signed up before the question existed: A Level teachers
insert into public.profiles (id, role, level, stage, updated_at)
select u.id, 'teacher', 'al', 'al', now()
from auth.users u
where lower(u.email) in ('dramokolo395@gmail.com', 'cslifeteacher@gmail.com', 'safaralimamarasulov3@gmail.com')
on conflict (id) do update set role = 'teacher', level = 'al', stage = 'al', updated_at = now();

-- 3. check: should list the three accounts as teacher / al
select u.email, p.role, p.level, p.stage
from auth.users u join public.profiles p on p.id = u.id
where lower(u.email) in ('dramokolo395@gmail.com', 'cslifeteacher@gmail.com', 'safaralimamarasulov3@gmail.com');
