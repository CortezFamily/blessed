insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blessed-avatars',
  'blessed-avatars',
  true,
  1500000,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "blessed avatar images are publicly readable" on storage.objects;
drop policy if exists "users upload their own blessed avatar" on storage.objects;
drop policy if exists "users update their own blessed avatar" on storage.objects;

create policy "blessed avatar images are publicly readable"
  on storage.objects for select to public
  using (bucket_id = 'blessed-avatars');

create policy "users upload their own blessed avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'blessed-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "users update their own blessed avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'blessed-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'blessed-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
