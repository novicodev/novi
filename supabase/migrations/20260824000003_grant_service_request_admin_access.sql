-- Restore the internal request inbox boundary without reopening public access.
revoke select, update, delete on public.service_requests from anon;
revoke insert, delete on public.service_requests from authenticated;
grant select, update on public.service_requests to authenticated;
grant insert (public_ref, idempotency_hash, contact_name, contact_channel, contact_value,
  event_type, event_date, message, consent_at, source) on public.service_requests to service_role;

drop policy if exists "service_requests authenticated select" on public.service_requests;
create policy "service_requests authenticated select"
  on public.service_requests for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "service_requests authenticated update" on public.service_requests;
create policy "service_requests authenticated update"
  on public.service_requests for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
