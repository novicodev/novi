-- P1 privacy gate: internal event/editor data requires an authenticated admin.
-- Public invitations keep read access to published_config only.

alter table public.events enable row level security;

drop policy if exists "events permissive all (MVP)" on public.events;
drop policy if exists "events public can read published only" on public.events;
drop policy if exists "events authenticated admin all" on public.events;

create policy "events public can read published only"
  on public.events for select
  to anon
  using (status = 'published');

create policy "events authenticated admin all"
  on public.events for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- The bucket remains publicly readable because published invitations reference
-- these assets. Uploads and mutations are internal editor operations.
drop policy if exists "invitation-assets permissive insert (MVP)" on storage.objects;
drop policy if exists "invitation-assets permissive update (MVP)" on storage.objects;
drop policy if exists "invitation-assets permissive delete (MVP)" on storage.objects;
drop policy if exists "invitation-assets authenticated admin insert" on storage.objects;
drop policy if exists "invitation-assets authenticated admin update" on storage.objects;
drop policy if exists "invitation-assets authenticated admin delete" on storage.objects;

create policy "invitation-assets authenticated admin insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'invitation-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "invitation-assets authenticated admin update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'invitation-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "invitation-assets authenticated admin delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
