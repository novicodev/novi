-- #278 / PR #299 review. Additive correction; retain applied migration history.
-- Existing release schemas and published snapshots are not rewritten.
create or replace function public.guard_project_production_settings() returns trigger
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
      and a.project_id=new.id and (ltrim(a.storage_path,'/') like new.id::text||'/%'
        or ltrim(a.storage_path,'/') like 'projects/'||new.id::text||'/%')
      and position('..' in a.storage_path)=0 and a.purpose='invitation' and a.asset_intent='hero'
      and a.usage_consent_at is not null and a.mime_type in ('image/jpeg','image/png','image/webp','image/gif')))
  then raise exception 'Unauthorized hero asset'; end if;
  return new;
end; $$;

-- New projects use release defaults; existing pinned presets remain readable and fixed.
create function public.keep_release_visual_defaults() returns trigger
language plpgsql security invoker set search_path='' as $$
declare previous jsonb;
begin
  if tg_op='UPDATE' then previous:=old.production_settings; end if;
  if new.production_settings is null or new.production_settings is not distinct from previous then return new; end if;
  if row(new.production_settings->>'palette',new.production_settings->>'typography') is distinct from
    row(coalesce(previous->>'palette','rosa-malva'),coalesce(previous->>'typography','italianno-playfair'))
  then raise exception 'Release owns visual presets'; end if;
  return new;
end; $$;
revoke all on function public.keep_release_visual_defaults() from public,anon,authenticated;
create trigger keep_release_visual_defaults before insert or update of production_settings on public.projects
for each row execute function public.keep_release_visual_defaults();

-- Administrative event fields do not race with runtime operations. Any attempt
-- to touch lifecycle fields (including a repeated stale=true invalidation) still
-- advances the CAS token, so source changes while already stale cannot be lost.
drop trigger zzz_advance_runtime_revision on public.events;
create trigger zzz_advance_runtime_revision before update of
  name,slug,type,form_answers,project_id,runtime_revision,runtime_draft,
  runtime_draft_fingerprint,runtime_draft_stale,runtime_approved_fingerprint,
  runtime_approved_at,runtime_approved_by,runtime_approval_policy,
  published_runtime,runtime_published_fingerprint,status,published_at
on public.events for each row execute function public.advance_runtime_revision();

create or replace function public.invalidate_commercial_runtime() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_id uuid; new_id uuid;
begin
  if tg_table_name='orders' then
    if row(new.total,new.deposit_amount,new.confirmed_addons,new.status='cancelled',new.onboarding_payment_exception_reason is not null,new.commercial_snapshot)
      is not distinct from row(old.total,old.deposit_amount,old.confirmed_addons,old.status='cancelled',old.onboarding_payment_exception_reason is not null,old.commercial_snapshot) then return new; end if;
    update public.events e set runtime_draft_stale=true,runtime_approved_fingerprint=null,
      runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
      from public.projects p where e.project_id=p.id and p.order_id=new.id;
  else
    if tg_table_name='project_payments' then
      if tg_op='UPDATE' and row(new.project_id,case when new.status='confirmed' then new.amount else 0 end)
        is not distinct from row(old.project_id,case when old.status='confirmed' then old.amount else 0 end) then return new; end if;
      if tg_op='INSERT' and new.status<>'confirmed' then return new; end if;
      if tg_op='DELETE' and old.status<>'confirmed' then return old; end if;
    elsif tg_table_name='service_requests' then
      if row(new.project_id,new.status in ('converted','in-production','delivered'))
        is not distinct from row(old.project_id,old.status in ('converted','in-production','delivered')) then return new; end if;
    elsif tg_op='UPDATE' and row(new.project_id,new.entitlement,new.source)
      is not distinct from row(old.project_id,old.entitlement,old.source) then return new;
    end if;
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

-- A creative brief is not a Rosa input. Ignore only unrelated metadata for Shared.
create or replace function public.invalidate_project_brief_runtime_draft() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_id uuid; new_id uuid;
begin
  if tg_op='UPDATE' and row(new.project_id,new.definition_id,new.definition_version,new.revision,new.title,new.summary,new.content)
    is not distinct from row(old.project_id,old.definition_id,old.definition_version,old.revision,old.title,old.summary,old.content) then return new; end if;
  if tg_op<>'INSERT' then old_id:=old.project_id; end if;
  if tg_op<>'DELETE' then new_id:=new.project_id; end if;
  update public.events e set runtime_draft_stale=true,runtime_approved_fingerprint=null,
    runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
    from public.projects p where e.project_id=p.id and (p.id=old_id or p.id=new_id)
      and p.production_settings->'release' is distinct from '{"implementationKey":"rosa-ceremonial","version":1}'::jsonb;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_project_brief_runtime_draft() from public,anon,authenticated;

-- Rosa consumes only its explicitly selected hero; Shared keeps hero/gallery.
create or replace function public.invalidate_project_asset_runtime_draft() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_id uuid; new_id uuid; old_asset uuid; new_asset uuid;
  old_relevant boolean:=false; new_relevant boolean:=false;
begin
  if tg_op='UPDATE' and row(new.id,new.project_id,new.storage_path,new.mime_type,new.purpose,new.usage_consent_at,new.asset_intent,new.display_order,new.approved_alt)
    is not distinct from row(old.id,old.project_id,old.storage_path,old.mime_type,old.purpose,old.usage_consent_at,old.asset_intent,old.display_order,old.approved_alt) then return new; end if;
  if tg_op<>'INSERT' then
    old_id:=old.project_id; old_asset:=old.id;
    old_relevant:=old.purpose='invitation' and old.usage_consent_at is not null and old.asset_intent in ('hero','gallery');
  end if;
  if tg_op<>'DELETE' then
    new_id:=new.project_id; new_asset:=new.id;
    new_relevant:=new.purpose='invitation' and new.usage_consent_at is not null and new.asset_intent in ('hero','gallery');
  end if;
  update public.events e set runtime_draft_stale=true,runtime_approved_fingerprint=null,
    runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
    from public.projects p where e.project_id=p.id and (
      (old_relevant and p.id=old_id and (p.production_settings->'release' is distinct from '{"implementationKey":"rosa-ceremonial","version":1}'::jsonb or p.production_settings->>'heroAssetId'=old_asset::text))
      or (new_relevant and p.id=new_id and (p.production_settings->'release' is distinct from '{"implementationKey":"rosa-ceremonial","version":1}'::jsonb or p.production_settings->>'heroAssetId'=new_asset::text)));
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_project_asset_runtime_draft() from public,anon,authenticated;

-- Rollback: redeploy the preceding application first. Restore the replaced
-- functions/triggers from 20260925043554 and 20261018235940, then drop
-- keep_release_visual_defaults trigger and function. Do not rewrite settings,
-- release documents, snapshots, grants or the public view.
