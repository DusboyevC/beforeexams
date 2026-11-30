-- BeforeExams, part 3. Paste into Supabase > SQL Editor and press Run. Safe to run again.

-- 1. Activity squares: the account remembers which days a student used the site.
alter table public.user_marks drop constraint if exists user_marks_kind_check;
alter table public.user_marks add constraint user_marks_kind_check check (kind in ('done', 'star', 'wrong', 'day'));

-- 2. Marks question by question, saved with each score.
alter table public.scores add column if not exists detail jsonb;

-- 3. Profile photos: a public "avatars" bucket; each student can only add, change or remove files in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];
drop policy if exists "avatars are public" on storage.objects;
drop policy if exists "own avatar insert" on storage.objects;
drop policy if exists "own avatar update" on storage.objects;
drop policy if exists "own avatar delete" on storage.objects;
create policy "avatars are public" on storage.objects for select using (bucket_id = 'avatars');
create policy "own avatar insert" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own avatar update" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own avatar delete" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
