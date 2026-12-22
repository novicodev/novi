-- #400: new templates no longer need a migration.
-- The database kept a closed list of template recipes. The application already
-- validates the exact recipe (templates/registry.ts, Zod) before the service-only
-- operations below, so the database now checks what it alone can protect: who
-- writes, payment and scope, revision order, media ownership, and that the
-- release belongs to the ordered design. The three families already in use keep
-- their exact v1 rules. No backfill, RLS, grant or public view changes.

create function novi_private.has_pinned_production_recipe(design text)
returns boolean language sql immutable security invoker set search_path='' as $$
  select coalesce(design in ('rosa-ceremonial','xv-romantico','luz-de-gracia'), false);
$$;
revoke all on function novi_private.has_pinned_production_recipe(text) from public,anon,authenticated;
grant execute on function novi_private.has_pinned_production_recipe(text) to service_role;

create or replace function public.guard_project_production_settings() returns trigger
language plpgsql security invoker set search_path='' as $$
declare s jsonb := new.production_settings;
begin
  if tg_op='UPDATE' and s is not distinct from old.production_settings then return new; end if;
  if tg_op='INSERT' and s is null then return new; end if;
  if current_user not in ('service_role','postgres') then raise exception 'Use authorized production settings operation'; end if;
  if s is null or new.project_mode<>'shared-runtime' or new.catalog_design_id is null
    or jsonb_typeof(s) is distinct from 'object'
    or not (s ?& array['revision','release','variant','palette','typography','heroFocalPoint','heroAssetId'])
    or (select count(*) from jsonb_object_keys(s))<>7
    or (
      (new.catalog_design_id='rosa-ceremonial'
        and s->'release' = '{"implementationKey":"rosa-ceremonial","version":1}'::jsonb
        and s->>'variant' = 'tul-floral'
        and s->>'palette' in ('rosa-malva','marfil-ciruela')
        and s->>'typography' in ('italianno-playfair','parisienne-cormorant'))
      or (new.catalog_design_id='xv-romantico'
        and s->'release' = '{"implementationKey":"xv-romantico","version":1}'::jsonb
        and s->>'variant' = 'jardin-floral' and s->>'palette' = 'rosa-marfil'
        and s->>'typography' = 'italianno-playfair')
      or (new.catalog_design_id='luz-de-gracia'
        and s->'release' = '{"implementationKey":"luz-de-gracia","version":1}'::jsonb
        and s->>'variant' = 'arco-eucaristico' and s->>'palette' = 'marfil-oro'
        and s->>'typography' = 'cormorant-dm-sans'
        and s->'heroAssetId' = 'null'::jsonb and s->>'heroFocalPoint' = 'center')
      or (not novi_private.has_pinned_production_recipe(new.catalog_design_id)
        and jsonb_typeof(s->'release') = 'object'
        and (select count(*) from jsonb_object_keys(s->'release')) = 2
        and s->'release'->'implementationKey' = to_jsonb(new.catalog_design_id)
        and jsonb_typeof(s->'release'->'version') = 'number'
        and s->'release'->>'version' ~ '^[1-9][0-9]{0,3}$'
        and s->>'variant' ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        and s->>'palette' ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
        and s->>'typography' ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
    ) is not true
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

create or replace function public.keep_release_visual_defaults() returns trigger
language plpgsql security invoker set search_path='' as $$
declare previous jsonb;
begin
  if tg_op='UPDATE' then previous:=old.production_settings; end if;
  if new.production_settings is null or new.production_settings is not distinct from previous then return new; end if;
  -- A template outside the pinned recipes brings its own presets; they may only
  -- change together with its release.
  if not novi_private.has_pinned_production_recipe(new.catalog_design_id) then
    if previous->'release' = new.production_settings->'release'
      and row(new.production_settings->>'palette',new.production_settings->>'typography') is distinct from row(previous->>'palette',previous->>'typography')
    then raise exception 'Release owns visual presets'; end if;
    return new;
  end if;
  if row(new.production_settings->>'palette',new.production_settings->>'typography') is distinct from
    row(coalesce(previous->>'palette',case when new.catalog_design_id='luz-de-gracia' then 'marfil-oro' when new.catalog_design_id='xv-romantico' then 'rosa-marfil' else 'rosa-malva' end),coalesce(previous->>'typography',case when new.catalog_design_id='luz-de-gracia' then 'cormorant-dm-sans' else 'italianno-playfair' end))
  then raise exception 'Release owns visual presets'; end if;
  return new;
end; $$;
revoke all on function public.keep_release_visual_defaults() from public,anon,authenticated;

create or replace function public.save_project_production_settings(
  p_project_id uuid, p_actor_user_id uuid, p_expected_revision integer, p_settings jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.projects%rowtype; o public.orders%rowtype;
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  -- Lock order: order -> project -> event. Commercial/payment operations already lock order.
  perform 1 from public.orders where id=(select order_id from public.projects where id=p_project_id) for update;
  select * into p from public.projects where id=p_project_id for update;
  if not found or p.catalog_design_id is null or p.project_mode<>'shared-runtime' then raise exception 'Design pending adaptation'; end if;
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

-- Every confirmed recipe reads only its settings and chosen hero, so only
-- projects without one (historical Shared) depend on the brief and the gallery.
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
      and p.production_settings is null;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_project_brief_runtime_draft() from public,anon,authenticated;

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
      (old_relevant and p.id=old_id and (p.production_settings is null or p.production_settings->>'heroAssetId'=old_asset::text))
      or (new_relevant and p.id=new_id and (p.production_settings is null or p.production_settings->>'heroAssetId'=new_asset::text)));
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_project_asset_runtime_draft() from public,anon,authenticated;

create or replace function novi_private.deliverable_order_scope(s jsonb, addons text[])
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare destination text := s->'delivery'->>'destination'; design text := s->'design'->>'id';
  variant text := s->'variant'->>'id';
begin
  if jsonb_typeof(s->'delivery') is distinct from 'object'
    or addons is null
    or not addons <@ array['music','photo-gallery','animated-envelope','novi-rsvp']::text[]
    or design='luz-de-gracia' then return false; end if;
  if destination='astro' then
    -- Missing and JSON null both mean no agreed variant. Empty/fictitious IDs do not.
    if s ? 'variant' and s->'variant' <> 'null'::jsonb
      and (jsonb_typeof(s->'variant') is distinct from 'object'
        or jsonb_typeof(s->'variant'->'id') is distinct from 'string'
        or coalesce(length(btrim(variant)),0)=0) then return false; end if;
    return (select count(*) from jsonb_object_keys(s->'delivery')) =
      (case when s->'delivery' ? 'availabilityEvidence' then 2 else 1 end)
      and (not (s->'delivery' ? 'availabilityEvidence')
        or (jsonb_typeof(s->'delivery'->'availabilityEvidence')='string'
          and length(btrim(s->'delivery'->>'availabilityEvidence')) between 20 and 1000));
  end if;
  if destination is distinct from 'novi' or jsonb_typeof(s->'variant') is distinct from 'object'
    or coalesce(length(variant),0)=0 then return false; end if;
  -- Preserve exact Novi recipe and addon support from the deployed contract.
  return (select count(*) from jsonb_object_keys(s->'delivery'))=2
    and ((s->'delivery'->'release'=jsonb_build_object('implementationKey',design,'version',1)
        and ((design='rosa-ceremonial' and variant='tul-floral')
          or (design='xv-romantico' and variant='jardin-floral')))
      or (not novi_private.has_pinned_production_recipe(design)
        and jsonb_typeof(s->'delivery'->'release')='object'
        and (select count(*) from jsonb_object_keys(s->'delivery'->'release'))=2
        and s->'delivery'->'release'->'implementationKey'=to_jsonb(design)
        and jsonb_typeof(s->'delivery'->'release'->'version')='number'
        and s->'delivery'->'release'->>'version' ~ '^[1-9][0-9]{0,3}$'))
    and addons <@ array['novi-rsvp']::text[];
end; $$;
revoke all on function novi_private.deliverable_order_scope(jsonb,text[]) from public,anon,authenticated;
grant execute on function novi_private.deliverable_order_scope(jsonb,text[]) to service_role;
notify pgrst, 'reload schema';

-- Rollback: restore the first five bodies from 20261103191822 and
-- deliverable_order_scope from 20261111224346, then drop
-- novi_private.has_pinned_production_recipe. Review first any project already
-- confirmed with another template; keep all settings, orders and snapshots.
