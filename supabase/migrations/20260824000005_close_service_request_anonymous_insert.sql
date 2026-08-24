-- Close the deployed anonymous INSERT drift; public intake is server-only.
revoke insert on public.service_requests from anon;
revoke insert (id, public_ref, idempotency_hash, status, contact_name, contact_channel,
  contact_value, event_type, event_date, message, consent_at, source, internal_notes,
  event_id, created_at, updated_at) on public.service_requests from anon;

drop policy if exists "service_requests anonymous validated insert" on public.service_requests;

-- Keep the server action's least-privilege intake path available.
grant insert (public_ref, idempotency_hash, contact_name, contact_channel, contact_value,
  event_type, event_date, message, consent_at, source) on public.service_requests to service_role;
