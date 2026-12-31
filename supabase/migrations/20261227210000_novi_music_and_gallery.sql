-- Music and photo gallery in the templates that execute them.
-- The application already checks each extra against the exact template
-- (`supportedCapabilities`, commercial/delivery.ts) before the service-only
-- operations below. The database accepts the two extras for the templates
-- outside the three pinned recipes, whose exact v1 rules do not change. The
-- animated envelope is still undeliverable. No backfill, RLS, grant or public
-- view changes.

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
    and addons <@ (case when novi_private.has_pinned_production_recipe(design)
      then array['novi-rsvp'] else array['novi-rsvp','music','photo-gallery'] end)::text[];
end; $$;
revoke all on function novi_private.deliverable_order_scope(jsonb,text[]) from public,anon,authenticated;
grant execute on function novi_private.deliverable_order_scope(jsonb,text[]) to service_role;

-- A draft of those templates now also reads the gallery and the song, so a
-- change in either asks to generate it again. Pinned recipes read only the
-- chosen hero, and projects without a recipe keep their rule.
create or replace function public.invalidate_project_asset_runtime_draft() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_id uuid; new_id uuid; old_asset uuid; new_asset uuid; old_intent text; new_intent text;
begin
  if tg_op='UPDATE' and row(new.id,new.project_id,new.storage_path,new.mime_type,new.purpose,new.usage_consent_at,new.asset_intent,new.display_order,new.approved_alt,new.audio_title,new.audio_artist)
    is not distinct from row(old.id,old.project_id,old.storage_path,old.mime_type,old.purpose,old.usage_consent_at,old.asset_intent,old.display_order,old.approved_alt,old.audio_title,old.audio_artist) then return new; end if;
  -- Only authorized media with an intent can be part of a draft.
  if tg_op<>'INSERT' and old.purpose='invitation' and old.usage_consent_at is not null then
    old_id:=old.project_id; old_asset:=old.id; old_intent:=old.asset_intent;
  end if;
  if tg_op<>'DELETE' and new.purpose='invitation' and new.usage_consent_at is not null then
    new_id:=new.project_id; new_asset:=new.id; new_intent:=new.asset_intent;
  end if;
  update public.events e set runtime_draft_stale=true,runtime_approved_fingerprint=null,
    runtime_approved_at=null,runtime_approved_by=null,runtime_approval_policy=null
    from public.projects p,
      (values (old_id,old_asset,old_intent),(new_id,new_asset,new_intent)) as changed(project_id,asset_id,intent)
    where e.project_id=p.id and p.id=changed.project_id and (
      (p.production_settings is null and changed.intent in ('hero','gallery'))
      or (p.production_settings is not null and changed.intent in ('hero','gallery')
        and p.production_settings->>'heroAssetId'=changed.asset_id::text)
      or (p.production_settings is not null and changed.intent in ('gallery','audio')
        and p.catalog_design_id not in ('rosa-ceremonial','xv-romantico','luz-de-gracia')));
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.invalidate_project_asset_runtime_draft() from public,anon,authenticated;
notify pgrst, 'reload schema';

-- Rollback: restore both bodies from 20261222234500_open_template_recipes.sql.
-- Review first any order already confirmed with music or gallery for a Novi
-- template; keep its snapshot.
