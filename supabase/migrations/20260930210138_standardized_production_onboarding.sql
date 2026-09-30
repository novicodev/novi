-- Commercial identity only. Slugs are permanent IDs, never runtime design config.
-- Existing Shared Runtime conversion already inserts NULL here; the original
-- project-mode migration made projects.template_id nullable but missed events.
alter table public.events alter column template drop not null;
create function public.check_event_template_owner() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.template is null and not exists (
    select 1 from public.projects where id = new.project_id and project_mode = 'shared-runtime'
  ) then raise exception 'Only Shared Runtime project events can omit a legacy template'; end if;
  return new;
end; $$;
revoke all on function public.check_event_template_owner() from public, anon, authenticated;
create trigger check_event_template_owner before insert or update of template, project_id on public.events
  for each row execute function public.check_event_template_owner();
alter table public.service_requests add column catalog_design_id text
  check (catalog_design_id is null or catalog_design_id ~ '^[a-z][a-z0-9-]{1,79}$');
alter table public.projects add column catalog_design_id text
  check (catalog_design_id is null or catalog_design_id ~ '^[a-z][a-z0-9-]{1,79}$');
comment on column public.projects.catalog_design_id is
  'Fixed commercial catalog item ID; independent of legacy template_id and runtime configuration.';
-- Existing resumable intakes keep their contract; only new projects use v1.
alter table public.projects add column onboarding_flow text not null default 'legacy'
  check (onboarding_flow in ('legacy', 'catalog-production-v1'));
alter table public.projects alter column onboarding_flow set default 'catalog-production-v1';

-- Transfer the pre-order selection atomically inside the existing conversion RPC.
create function public.transfer_catalog_selection() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if old.project_id is null and new.project_id is not null and new.catalog_design_id is not null then
    update public.projects set catalog_design_id = new.catalog_design_id where id = new.project_id;
  end if;
  return new;
end; $$;
revoke all on function public.transfer_catalog_selection() from public, anon, authenticated;
create trigger transfer_catalog_selection after update of project_id on public.service_requests
  for each row execute function public.transfer_catalog_selection();

create function public.keep_catalog_selection() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if old.catalog_design_id is not null and new.catalog_design_id is distinct from old.catalog_design_id then
    raise exception 'Catalog selection is fixed';
  end if;
  return new;
end; $$;
revoke all on function public.keep_catalog_selection() from public, anon, authenticated;
create trigger keep_project_catalog_selection before update of catalog_design_id on public.projects
  for each row execute function public.keep_catalog_selection();
create trigger keep_request_catalog_selection before update of catalog_design_id on public.service_requests
  for each row execute function public.keep_catalog_selection();

-- Persistence for the existing additive ProjectEntitlementGrant vocabulary.
-- Private service-only data: clients never award their own addons.
create table public.project_entitlement_grants (
  project_id uuid not null references public.projects(id) on delete cascade,
  entitlement text not null check (entitlement in ('whatsappRsvp','noviRsvp','guestManagement','music','gallery','envelopeMotion','giftRegistry')),
  source text not null check (source in ('addon','manual-grant')),
  created_at timestamptz not null default now(),
  primary key (project_id, entitlement, source)
);
alter table public.project_entitlement_grants enable row level security;
revoke all on public.project_entitlement_grants from public, anon, authenticated;
grant select, insert, update, delete on public.project_entitlement_grants to service_role;

-- Admin conversion captures the commercial identity and purchased addons in
-- the same transaction as the order/project/token. Existing RPC stays legacy-compatible.
create function public.convert_catalog_request_to_project(
  p_request_id uuid, p_package_id uuid, p_event_name text,
  p_token_hash text, p_actor_user_id uuid, p_catalog_design_id text,
  p_project_grants jsonb default '[]'::jsonb
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_request public.service_requests%rowtype; v_result jsonb;
begin
  select * into v_request from public.service_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_request.project_id is not null then
    return jsonb_build_object('project_id', v_request.project_id, 'existing', true);
  end if;
  if p_catalog_design_id is null then raise exception 'Catalog selection required'; end if;
  update public.service_requests set catalog_design_id = p_catalog_design_id where id = p_request_id;
  v_result := public.convert_service_request_to_project(p_request_id, p_package_id, null,
    p_event_name, p_token_hash, p_actor_user_id, 'shared-runtime');
  insert into public.project_entitlement_grants(project_id, entitlement, source)
    select (v_result->>'project_id')::uuid, value->>'entitlement', value->>'source'
    from jsonb_array_elements(p_project_grants) on conflict do nothing;
  return v_result;
end; $$;
revoke all on function public.convert_catalog_request_to_project(uuid,uuid,text,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.convert_catalog_request_to_project(uuid,uuid,text,text,uuid,text,jsonb) to service_role;

-- Direct-admin projects use the same owner, assigning a design once before
-- issuing an intake token, without ever selecting a legacy template.
create function public.issue_catalog_onboarding_access(
  p_project_id uuid, p_catalog_design_id text, p_token_hash text, p_actor_user_id uuid
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_project public.projects%rowtype; v_revision integer;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or p_actor_user_id is null or p_catalog_design_id is null then raise exception 'Invalid project or selection'; end if;
  if v_project.project_mode <> 'shared-runtime' then raise exception 'Invalid onboarding flow'; end if;
  -- Issuing a first intake for an older Shared Runtime project also uses the
  -- new flow. Existing access rows cause a unique violation and full rollback.
  update public.projects set catalog_design_id = p_catalog_design_id, onboarding_flow = 'catalog-production-v1' where id = p_project_id;
  insert into public.project_onboarding_access(project_id, token_hash, issued_by)
    values (p_project_id, p_token_hash, p_actor_user_id) returning revision into v_revision;
  return jsonb_build_object('revision', v_revision);
end; $$;
revoke all on function public.issue_catalog_onboarding_access(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.issue_catalog_onboarding_access(uuid,text,text,uuid) to service_role;

-- No inference/backfill from historical labels or creative briefs.
-- Rollback: export commercial IDs/grants first; remove triggers/functions above,
-- then drop project_entitlement_grants and the two catalog_design_id columns.
-- Existing template/project mode constraints, RLS and publication stay intact.
