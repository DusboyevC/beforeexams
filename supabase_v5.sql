-- BeforeExams v5: tighter profile photo rules. Run once in Supabase > SQL Editor.
-- Photos stay viewable by their web address (the bucket is public), but nobody can list the whole folder of
-- photos through the API any more; a student can only look up files in their own folder.
drop policy if exists "avatars are public" on storage.objects;
drop policy if exists "own avatar select" on storage.objects;
create policy "own avatar select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
