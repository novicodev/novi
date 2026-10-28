-- #310: optional Countdown choice for the two exact v1 releases.
-- No backfill: historical settings and snapshots remain byte-for-byte unchanged.
create or replace function public.guard_project_production_settings() returns trigger
language plpgsql security invoker set search_path='' as $$
declare s jsonb := new.production_settings;
begin
  if tg_op='UPDATE' and s is not distinct from old.production_settings then return new; end if;
  if tg_op='INSERT' and s is null then return new; end if;
  if current_user not in ('service_role','postgres') then raise exception 'Use authorized production settings operation'; end if;
  if s is null or new.project_mode<>'shared-runtime' or coalesce(new.catalog_design_id,'') not in ('rosa-ceremonial','xv-romantico')
    or jsonb_typeof(s) is distinct from 'object'
    or not (s ?& array['revision','release','variant','palette','typography','heroFocalPoint','heroAssetId'])
    or exists(select 1 from jsonb_object_keys(s) k where k not in
      ('revision','release','variant','palette','typography','heroFocalPoint','heroAssetId','countdownVariant'))
    or (s ? 'countdownVariant' and (jsonb_typeof(s->'countdownVariant') is distinct from 'string'
      or coalesce(s->>'countdownVariant','') not in ('classic','editorial')))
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

revoke all on function public.guard_project_production_settings() from public,anon,authenticated;

-- Rollback: keep this additive guard while restoring the preceding application.
-- Do not restore the seven-key guard while projects contain countdownVariant.
-- Preserve settings and published snapshots; never strip choices as rollback.
