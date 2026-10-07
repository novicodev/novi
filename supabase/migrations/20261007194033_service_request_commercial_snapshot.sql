-- #285: nullable historical evidence; no reconstructed prices or backfill.
alter table public.service_requests add column commercial_snapshot jsonb;
alter table public.service_requests add constraint service_request_commercial_snapshot_shape
  check (commercial_snapshot is null or (
    jsonb_typeof(commercial_snapshot) = 'object'
    and commercial_snapshot @> '{"version":1,"currency":"COP"}'::jsonb
    and jsonb_typeof(commercial_snapshot->'design') = 'object'
    and jsonb_typeof(commercial_snapshot->'variant') = 'object'
    and jsonb_typeof(commercial_snapshot->'base') = 'object'
    and jsonb_typeof(commercial_snapshot->'addons') = 'array'
    and jsonb_typeof(commercial_snapshot->'total') = 'number'
    and commercial_snapshot ?& array['design','variant','base','addons','total']
  ));

-- Keep the existing admin-only SELECT/UPDATE policies and server-only insert.
revoke all (commercial_snapshot) on public.service_requests from anon;
grant insert (commercial_snapshot) on public.service_requests to service_role;

create function public.preserve_service_request_commercial_snapshot()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.commercial_snapshot is distinct from old.commercial_snapshot then
    raise exception 'Request commercial snapshot is immutable';
  end if;
  return new;
end;
$$;
revoke all on function public.preserve_service_request_commercial_snapshot() from public, anon, authenticated;
create trigger preserve_service_request_commercial_snapshot
before update on public.service_requests
for each row execute function public.preserve_service_request_commercial_snapshot();

comment on column public.service_requests.commercial_snapshot is
  'Versioned server-calculated quote reviewed at public submission. NULL means Por confirmar. No grants or onboarding authorization.';

-- Rollback (human-reviewed only): revert app first; archive evidence before
-- dropping trigger, function, constraint and column. Never backfill NULL rows.
