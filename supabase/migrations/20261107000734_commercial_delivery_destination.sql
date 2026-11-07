-- #336 / ADR 0034. Extend existing immutable evidence, no backfill or new lifecycle.
-- service-only conversion remains the only administrative close API.
create function novi_private.deliverable_order_scope(s jsonb, addons text[])
returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare destination text := s->'delivery'->>'destination'; design text := s->'design'->>'id';
  variant text := s->'variant'->>'id';
begin
  if jsonb_typeof(s->'delivery') is distinct from 'object'
    or jsonb_typeof(s->'variant') is distinct from 'object'
    or coalesce(length(variant),0)=0 or addons is null
    or not addons <@ array['music','photo-gallery','animated-envelope','novi-rsvp']::text[]
    or design='luz-de-gracia' then return false; end if;
  if destination='astro' then
    return (select count(*) from jsonb_object_keys(s->'delivery')) =
      (case when s->'delivery' ? 'availabilityEvidence' then 2 else 1 end)
      and (cardinality(addons)=0 or (jsonb_typeof(s->'delivery'->'availabilityEvidence')='string'
        and length(btrim(s->'delivery'->>'availabilityEvidence')) between 20 and 1000));
  end if;
  if destination is distinct from 'novi' then return false; end if;
  -- Same exact recipe identities as the production-settings SQL contract (#278).
  -- Executable capability parity with TS manifests is covered by the matrix tests.
  return (select count(*) from jsonb_object_keys(s->'delivery'))=2
    and s->'delivery'->'release'=jsonb_build_object('implementationKey',design,'version',1)
    and ((design='rosa-ceremonial' and variant='tul-floral')
      or (design='xv-romantico' and variant='jardin-floral'))
    and addons <@ array['novi-rsvp']::text[];
end; $$;
revoke all on function novi_private.deliverable_order_scope(jsonb,text[]) from public,anon,authenticated;
grant execute on function novi_private.deliverable_order_scope(jsonb,text[]) to service_role;

create or replace function public.confirm_base_invitation_request(
  p_request_id uuid,p_event_name text,p_catalog_design_id text,p_total numeric,p_deposit numeric,
  p_confirmed_addons text[],p_expected_updated_at timestamptz,p_actor_user_id uuid,
  p_intake_revision integer default null,p_event_state jsonb default null,p_commercial_snapshot jsonb default null, p_slug text default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.service_requests%rowtype; d public.request_intakes%rowtype;
  cid uuid; oid uuid; pid uuid; eid uuid; v_slug text; v_base text;
  v_suffix integer := 1; v_tail text; v_constraint text; v_config jsonb;
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  select * into r from public.service_requests where id=p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if r.project_id is not null then
    if not exists(select 1 from public.projects p join public.orders o on o.id=p.order_id
      join public.events e on e.project_id=p.id where p.id=r.project_id
      and p.catalog_design_id=p_catalog_design_id and e.name=p_event_name
      and o.total is not distinct from p_total and o.deposit_amount is not distinct from p_deposit
      and o.confirmed_addons is not distinct from p_confirmed_addons
      and o.commercial_snapshot is not distinct from p_commercial_snapshot
      and exists(select 1 from public.project_activity where project_id=p.id
        and event_type='project_created_from_request' and metadata->>'expected_updated_at'=p_expected_updated_at::text))
    then raise exception 'Commercial revision conflict'; end if;
    return jsonb_build_object('project_id',r.project_id,'slug',(select slug from public.projects where id=r.project_id),'existing',true);
  end if;
  if p_total is not null and (p_total::text in ('NaN','Infinity','-Infinity') or p_total<0 or p_total>9999999999999 or p_total<>trunc(p_total)) then raise exception 'Invalid agreed price'; end if;
  if p_deposit is not null and (p_deposit::text in ('NaN','Infinity','-Infinity') or p_deposit<0 or p_deposit>9999999999999 or p_deposit<>trunc(p_deposit)) then raise exception 'Invalid deposit'; end if;
  if r.status<>'qualified' or r.updated_at is distinct from p_expected_updated_at then raise exception 'Commercial revision conflict'; end if;
  if p_catalog_design_id is null
    or length(btrim(p_event_name)) not between 2 and 100 or p_confirmed_addons is null then raise exception 'Invalid scope'; end if;
  -- Metadata is built from the shared TypeScript catalog by the gated server
  -- action, never accepted from its browser input. SQL validates consistency.
  if p_commercial_snapshot is null or jsonb_typeof(p_commercial_snapshot)<>'object'
    or p_commercial_snapshot->>'currency' is distinct from 'COP'
    or p_commercial_snapshot->>'version' is distinct from '1'
    or p_commercial_snapshot->'design'->>'id' is distinct from p_catalog_design_id
    or (p_commercial_snapshot->>'agreedTotal')::numeric is distinct from p_total
    or (p_commercial_snapshot->'payment'->>'amount')::numeric is distinct from p_deposit
    or jsonb_typeof(p_commercial_snapshot->'addons') is distinct from 'array'
    or (p_commercial_snapshot->>'basePrice')::numeric is null
    or (p_commercial_snapshot->>'basePrice')::numeric < 0
    or (p_commercial_snapshot->>'calculatedTotal')::numeric is null
    or p_total is null or p_deposit is null
    or p_commercial_snapshot->'payment'->>'mode' not in ('full','half','custom')
  then raise exception 'Invalid commercial snapshot'; end if;
  if (select coalesce(array_agg(item->>'id' order by item->>'id'),array[]::text[])
      from jsonb_array_elements(p_commercial_snapshot->'addons') item)
    is distinct from (select coalesce(array_agg(id order by id),array[]::text[]) from unnest(p_confirmed_addons) id)
    or exists(select 1 from jsonb_array_elements(p_commercial_snapshot->'addons') item
      where item->>'currency' is distinct from 'COP' or (item->>'price')::numeric is null
        or (item->>'price')::numeric < 0)
    or (p_commercial_snapshot->>'calculatedTotal')::numeric is distinct from
      ((p_commercial_snapshot->>'basePrice')::numeric +
        (select coalesce(sum((item->>'price')::numeric),0) from jsonb_array_elements(p_commercial_snapshot->'addons') item))
    or (p_total is distinct from (p_commercial_snapshot->>'calculatedTotal')::numeric
      and coalesce(length(btrim(p_commercial_snapshot->>'adjustmentReason')),0) not between 3 and 500)
    or (p_commercial_snapshot->'payment'->>'mode'='full' and p_deposit is distinct from p_total)
    or (p_commercial_snapshot->'payment'->>'mode'='half' and p_deposit is distinct from ceil(p_total/2))
  then raise exception 'Inconsistent commercial snapshot'; end if;
  -- Replay above returns the exact original evidence before applying today's gate.
  if novi_private.deliverable_order_scope(p_commercial_snapshot,p_confirmed_addons) is not true then
    raise exception 'Undeliverable commercial scope';
  end if;
  select * into d from public.request_intakes where request_id=r.id for update;
  if found then
    if d.status not in ('active','submitted') or d.revision is distinct from p_intake_revision
      or p_event_state->'form_answers' is distinct from d.form_answers then raise exception 'Intake revision conflict'; end if;
    if exists(select 1 from public.request_intake_assets where request_id=r.id and status<>'ready') then raise exception 'Upload pending'; end if;
  end if;
  insert into public.customers(name,email,phone) values(r.contact_name,
    case when r.contact_channel='email' then r.contact_value end,
    case when r.contact_channel='whatsapp' then r.contact_value end) returning id into cid;
  insert into public.orders(customer_id,package_id,total,deposit_amount,confirmed_addons,currency,status,commercial_snapshot)
    values(cid,null,p_total,p_deposit,p_confirmed_addons,'COP','draft',p_commercial_snapshot) returning id into oid;
  pid:=coalesce(d.future_project_id,gen_random_uuid());
  if p_slug is null then
    -- Same NFD/ASCII normalization as suggestEventSlug in src/lib/slug.ts.
    v_base := lower(btrim(p_event_name));
    v_base := regexp_replace(normalize(v_base, NFD), U&'[\0300-\036f]', '', 'g');
    v_base := btrim(regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'), '-');
    v_base := rtrim(left(coalesce(nullif(v_base,''),'evento'),60),'-');
    if length(v_base)<3 or v_base=any(array['admin','api','supabase','login','events','auth','static','public','assets','organizer','request','start','i','privacidad','invitaciones','robots','sitemap']) then
      v_base := 'evento-'||v_base;
    end if;
  else
    v_base := btrim(p_slug);
  end if;
  if length(v_base) not between 3 and 60 or v_base !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    or v_base=any(array['admin','api','supabase','login','events','auth','static','public','assets','organizer','request','start','i','privacidad','invitaciones','robots','sitemap'])
    then raise exception 'Invalid invitation slug'; end if;
  -- Serialize short conversion allocations, including overlapping bases (alma / alma-2).
  -- Other project creators remain protected by the existing UNIQUE indexes and retry below.
  perform pg_advisory_xact_lock(302,1);
  loop
    if v_suffix>10000 then raise exception 'Invitation slug allocation exhausted'; end if;
    v_tail := case when v_suffix=1 then '' else '-'||v_suffix::text end;
    v_slug := rtrim(left(v_base,60-length(v_tail)),'-')||v_tail;
    if exists(select 1 from public.projects where slug=v_slug)
      or exists(select 1 from public.events where slug=v_slug)
      or exists(select 1 from public.organizer_accounts where slug=v_slug)
      or exists(select 1 from public.guests where slug=v_slug) then
      v_suffix := v_suffix+1;
      continue;
    end if;
    v_config := coalesce(p_event_state->'invitation_config','{}'::jsonb);
    if jsonb_typeof(v_config->'event')='object' then
      v_config := jsonb_set(v_config,'{event,slug}',to_jsonb(v_slug));
    end if;
    begin
      insert into public.projects(id,customer_id,order_id,package_id,template_id,project_mode,status,slug,catalog_design_id,onboarding_flow)
        values(pid,cid,oid,null,null,'shared-runtime','draft',v_slug,p_catalog_design_id,'catalog-production-v1');
      insert into public.events(project_id,slug,name,type,date,time,location,celebrant,template,form_answers,invitation_config)
        values(pid,v_slug,p_event_name,r.event_type,coalesce((p_event_state->>'date')::date,r.event_date),
          (p_event_state->>'time')::time,p_event_state->>'location',p_event_state->>'celebrant',null,
          coalesce(d.form_answers,jsonb_strip_nulls(jsonb_build_object('type',r.event_type))),v_config) returning id into eid;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = CONSTRAINT_NAME;
      if v_constraint not in ('idx_projects_slug_unique','events_slug_key') then raise; end if;
      v_suffix := v_suffix+1;
    end;
  end loop;
  if d.request_id is not null then
    insert into public.project_assets(id,project_id,storage_path,filename,mime_type,byte_size,purpose,usage_consent_at,asset_intent,approved_alt)
      select id,pid,storage_path,filename,mime_type,byte_size,'invitation',usage_consent_at,'hero',approved_alt from public.request_intake_assets where request_id=r.id;
    delete from public.request_intake_assets where request_id=r.id;
    update public.request_intakes set status='promoted',form_answers='{}',revision=revision+1 where request_id=r.id;
  end if;
  update public.service_requests set project_id=pid,status='converted',
    intake_state=case when d.request_id is not null then 'promoted' else null end where id=r.id;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    values(pid,p_actor_user_id,'admin','project_created_from_request',jsonb_build_object('service_request_id',r.id,'scope_confirmed',true,'expected_updated_at',p_expected_updated_at::text,'intake_promoted',d.request_id is not null));
  return jsonb_build_object('project_id',pid,'event_id',eid,'slug',v_slug,'existing',false);
end; $$;
revoke all on function public.confirm_base_invitation_request(uuid,text,text,numeric,numeric,text[],timestamptz,uuid,integer,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.confirm_base_invitation_request(uuid,text,text,numeric,numeric,text[],timestamptz,uuid,integer,jsonb,jsonb,text) to service_role;


-- Reuse the existing #278 settings and event lifecycle. Explicit Astro orders
-- retain administration/payments, but cannot become Novi output by changing settings.
create function public.guard_commercial_delivery_sources() returns trigger
language plpgsql security invoker set search_path='' as $$
declare s jsonb; release jsonb; variant text;
begin
  if tg_table_name='projects' then
    if new.production_settings is null or (tg_op='UPDATE' and new.production_settings is not distinct from old.production_settings) then return new; end if;
    select commercial_snapshot into s from public.orders where id=new.order_id;
    release:=new.production_settings->'release'; variant:=new.production_settings->>'variant';
  else
    if new.runtime_draft is not distinct from old.runtime_draft and new.published_runtime is not distinct from old.published_runtime then return new; end if;
    select o.commercial_snapshot into s from public.projects p join public.orders o on o.id=p.order_id where p.id=new.project_id;
    if new.published_runtime is distinct from old.published_runtime and new.published_runtime is not null then
      release:=new.published_runtime->'release'; variant:=new.published_runtime->'design'->>'variant';
    else
      release:=new.runtime_draft->'release'; variant:=new.runtime_draft->'design'->>'variant';
    end if;
  end if;
  -- Historical evidence remains readable and keeps its previous production contract.
  if not coalesce(s ? 'delivery',false) then return new; end if;
  if s->'delivery'->>'destination' is distinct from 'novi' then raise exception 'Astro delivery cannot use Novi production'; end if;
  if release is not null and (release is distinct from s->'delivery'->'release' or variant is distinct from s->'variant'->>'id') then
    raise exception 'Confirmed release incompatible';
  end if;
  return new;
end; $$;
revoke all on function public.guard_commercial_delivery_sources() from public,anon,authenticated;
create trigger guard_commercial_delivery_settings before insert or update of production_settings on public.projects
for each row execute function public.guard_commercial_delivery_sources();
create trigger guard_commercial_delivery_runtime before update of runtime_draft,published_runtime on public.events
for each row execute function public.guard_commercial_delivery_sources();

notify pgrst, 'reload schema';
-- Rollback: retain snapshots and this fail-closed gate. Revert app presentation
-- only; never restore a conversion API that accepts missing destination/support.
