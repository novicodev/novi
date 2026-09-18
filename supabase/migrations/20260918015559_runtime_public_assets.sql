-- Immutable public copies of assets selected by a Shared Runtime publication.
-- Source objects remain in the private project-assets bucket; only the
-- server/service role writes this bucket during publication.
insert into storage.buckets (id, name, public)
  values ('runtime-assets', 'runtime-assets', true)
  on conflict (id) do update set public = true;

drop policy if exists "runtime-assets public read" on storage.objects;
create policy "runtime-assets public read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'runtime-assets');

-- Rollback:
--   drop policy if exists "runtime-assets public read" on storage.objects;
--   delete from storage.buckets where id = 'runtime-assets';
