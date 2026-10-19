-- #278. Private settings reuse project ownership; public view keeps its explicit projection.
alter table public.projects add column production_settings jsonb;
alter table public.events add column runtime_revision bigint not null default 0 check (runtime_revision >= 0);
comment on column public.projects.production_settings is 'Private, pinned Rosa recipe and scoped hero selection. Not public content.';
comment on column public.events.runtime_revision is 'Monotonic CAS token for runtime writes and canonical-source invalidation.';

-- Every event update changes the CAS token, including repeated invalidations while stale.
create function public.advance_runtime_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  new.runtime_revision := old.runtime_revision + 1;
  return new;
end; $$;
revoke all on function public.advance_runtime_revision() from public,anon,authenticated;
create trigger zzz_advance_runtime_revision before update on public.events
for each row execute function public.advance_runtime_revision();

create function public.guard_project_production_settings() returns trigger
language plpgsql security invoker set search_path='' as $$
declare s jsonb := new.production_settings;
begin
  if tg_op='UPDATE' and s is not distinct from old.production_settings then return new; end if;
  if tg_op='INSERT' and s is null then return new; end if;
  if current_user not in ('service_role','postgres') then raise exception 'Use authorized production settings operation'; end if;
  if s is null or new.project_mode<>'shared-runtime' or new.catalog_design_id is distinct from 'rosa-ceremonial'
    or jsonb_typeof(s) is distinct from 'object'
    or not (s ?& array['revision','release','variant','palette','typography','heroFocalPoint','heroAssetId'])
    or (select count(*) from jsonb_object_keys(s))<>7
    or s->'release' is distinct from '{"implementationKey":"rosa-ceremonial","version":1}'::jsonb
    or s->>'variant' is distinct from 'tul-floral'
    or coalesce(s->>'palette','') not in ('rosa-malva','marfil-ciruela')
    or coalesce(s->>'typography','') not in ('italianno-playfair','parisienne-cormorant')
    or coalesce(s->>'heroFocalPoint','') not in ('center','top','bottom')
    or jsonb_typeof(s->'revision') is distinct from 'number'
    or (s->>'revision') !~ '^[1-9][0-9]*$'
    or (s->>'revision')::numeric > 2147483647
  then raise exception 'Invalid production settings'; end if;
  if (s->>'revision')::integer <> (case when tg_op='INSERT' then 1 else coalesce((old.production_settings->>'revision')::integer,0)+1 end)
  then raise exception 'Production revision conflict'; end if;
  if s->'heroAssetId' <> 'null'::jsonb and (
    jsonb_typeof(s->'heroAssetId') is distinct from 'string'
    or not exists(select 1 from public.project_assets a where a.id::text=s->>'heroAssetId'
      and a.project_id=new.id and a.purpose='invitation' and a.asset_intent='hero'
      and a.usage_consent_at is not null and a.mime_type in ('image/jpeg','image/png','image/webp','image/avif')))
  then raise exception 'Unauthorized hero asset'; end if;
  return new;
end; $$;
revoke all on function public.guard_project_production_settings() from public,anon,authenticated;
create trigger guard_project_production_settings before insert or update of production_settings on public.projects
for each row execute function public.guard_project_production_settings();

-- Service-only, explicit operator confirmation; never reads request quote intent.
create function public.save_project_production_settings(
  p_project_id uuid, p_actor_user_id uuid, p_expected_revision integer, p_settings jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.projects%rowtype; o public.orders%rowtype;
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  -- Lock order: order -> project -> event. Commercial/payment operations already lock order.
  perform 1 from public.orders where id=(select order_id from public.projects where id=p_project_id) for update;
  select * into p from public.projects where id=p_project_id for update;
  if not found or p.catalog_design_id is distinct from 'rosa-ceremonial' or p.project_mode<>'shared-runtime' then raise exception 'Design pending adaptation'; end if;
  select * into o from public.orders where id=p.order_id;
  if not found or o.commercial_snapshot->'design'->>'id' is distinct from p.catalog_design_id
    or not public.onboarding_commercial_ready(p_project_id) then raise exception 'Confirmed scope and payment required'; end if;
  if o.commercial_snapshot->'variant'->>'id' is not null and o.commercial_snapshot->'variant'->>'id' is distinct from p_settings->>'variant'
  then raise exception 'Confirmed variant incompatible'; end if;
  if p_expected_revision is null or p_expected_revision<>coalesce((p.production_settings->>'revision')::integer,0)
    or (p_settings->>'revision')::integer is distinct from p_expected_revision+1 then raise exception 'Production revision conflict'; end if;
  update public.projects set production_settings=p_settings where id=p_project_id;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
  values(p_project_id,p_actor_user_id,'admin','production_settings_confirmed',jsonb_build_object('revision',p_settings->'revision','release',p_settings->'release','variant',p_settings->'variant'));
  return p_settings;
end; $$;
revoke all on function public.save_project_production_settings(uuid,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.save_project_production_settings(uuid,uuid,integer,jsonb) to service_role;

create function public.invalidate_production_settings_runtime() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if row(new.production_settings,new.catalog_design_id,new.order_id,new.project_mode) is distinct from row(old.production_settings,old.catalog_design_id,old.order_id,old.project_mode) then
    update public.events set runtime_draft_stale=true, runtime_approved_fingerprint=null,
      runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null where project_id=new.id;
  end if;
  return new;
end; $$;
revoke all on function public.invalidate_production_settings_runtime() from public,anon,authenticated;
create trigger invalidate_production_settings_runtime after update of production_settings,catalog_design_id,order_id,project_mode on public.projects
for each row execute function public.invalidate_production_settings_runtime();

-- Existing brief/assets/facts invalidation triggers also advance runtime_revision.
-- Commercial sources were previously checked only during compilation; invalidate them transactionally too.
create function public.invalidate_commercial_runtime() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_id uuid; new_id uuid;
begin
  if tg_table_name='orders' then
    if row(new.total,new.deposit_amount,new.confirmed_addons,new.status,new.onboarding_payment_exception_reason,new.commercial_snapshot)
      is not distinct from row(old.total,old.deposit_amount,old.confirmed_addons,old.status,old.onboarding_payment_exception_reason,old.commercial_snapshot) then return new; end if;
    update public.events e set runtime_draft_stale=true,runtime_approved_fingerprint=null,
      runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
      from public.projects p where e.project_id=p.id and p.order_id=new.id;
  else
    if tg_op<>'INSERT' then old_id:=old.project_id; end if;
    if tg_op<>'DELETE' then new_id:=new.project_id; end if;
    update public.events set runtime_draft_stale=true,runtime_approved_fingerprint=null,
      runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
      where project_id=old_id or project_id=new_id;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_commercial_runtime() from public,anon,authenticated;
create trigger invalidate_order_runtime after update on public.orders for each row execute function public.invalidate_commercial_runtime();
create trigger invalidate_payment_runtime after insert or update or delete on public.project_payments for each row execute function public.invalidate_commercial_runtime();
create trigger invalidate_request_runtime after update of status on public.service_requests for each row execute function public.invalidate_commercial_runtime();
create trigger invalidate_entitlement_runtime after insert or update or delete on public.project_entitlement_grants for each row execute function public.invalidate_commercial_runtime();

-- Rollback: review any pinned projects first. Drop the triggers/functions introduced above,
-- drop save_project_production_settings(uuid,uuid,integer,jsonb), then production_settings
-- and runtime_revision. Roll back application CAS/settings reads before dropping columns.
-- No snapshot backfill, public-view change, RLS expansion or production execution.
