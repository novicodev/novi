-- Manual Astro confirmation is the explicit acceptance of scope.
-- No snapshots are rewritten; historical replay remains ahead of this gate.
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
    and s->'delivery'->'release'=jsonb_build_object('implementationKey',design,'version',1)
    and ((design='rosa-ceremonial' and variant='tul-floral')
      or (design='xv-romantico' and variant='jardin-floral'))
    and addons <@ array['novi-rsvp']::text[];
end; $$;
revoke all on function novi_private.deliverable_order_scope(jsonb,text[]) from public,anon,authenticated;
grant execute on function novi_private.deliverable_order_scope(jsonb,text[]) to service_role;
notify pgrst, 'reload schema';
-- Rollback: restore only the previous helper body for NEW confirmations; retain
-- all snapshots (including variant:null) and the existing Astro production guards.
