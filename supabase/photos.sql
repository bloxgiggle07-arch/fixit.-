-- Photos on problems. Safe to run on an existing database; it only adds things.
alter table public.problems add column image_path text
  check (image_path ~ ('^' || author_id::text || '/[0-9a-f-]{36}\.jpg$'));
grant insert (image_path), update (image_path) on public.problems to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('problem-images', 'problem-images', true, 1572864, array['image/jpeg']);

-- Anti-spam: at most 20 uploads per member per day.
create function public.can_upload_photo() returns boolean
language sql security definer set search_path = '' stable as $$
  select count(*) < 20 from storage.objects
  where bucket_id = 'problem-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and created_at > now() - interval '1 day'
$$;
revoke execute on function public.can_upload_photo() from public, anon;
grant execute on function public.can_upload_photo() to authenticated;

-- Members can only add and remove files in their own folder.
create policy "add own problem photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'problem-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.can_upload_photo());
create policy "see own problem photo" on storage.objects for select to authenticated
  using (bucket_id = 'problem-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "remove own problem photo" on storage.objects for delete to authenticated
  using (bucket_id = 'problem-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
