-- Narrow service-only actor validation, without granting auth.users access.
create schema if not exists novi_private;
revoke all on schema novi_private from public,anon,authenticated;
grant usage on schema novi_private to service_role;
create function novi_private.is_commercial_admin(p_actor uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from auth.users where id=p_actor and raw_app_meta_data->>'role'='admin')
$$;
revoke all on function novi_private.is_commercial_admin(uuid) from public,anon,authenticated;
grant execute on function novi_private.is_commercial_admin(uuid) to service_role;

-- #235. Review docs/base-addons-activation.md and snapshot BEFORE deploying.
-- Packages remain historical data; do not rewrite their capability arrays.
alter table public.orders alter column package_id drop not null;
alter table public.projects alter column package_id drop not null;
alter table public.orders add column confirmed_addons text[],
  add column onboarding_payment_exception_reason text;
alter table public.orders add constraint orders_confirmed_addons_check check (
  confirmed_addons is null or (confirmed_addons <@ array['music','photo-gallery','animated-envelope','novi-rsvp']::text[]
    and cardinality(confirmed_addons) =
      (case when 'music'=any(confirmed_addons) then 1 else 0 end)
      + (case when 'photo-gallery'=any(confirmed_addons) then 1 else 0 end)
      + (case when 'animated-envelope'=any(confirmed_addons) then 1 else 0 end)
      + (case when 'novi-rsvp'=any(confirmed_addons) then 1 else 0 end)));
alter table public.orders add constraint orders_deposit_threshold_check check (
  deposit_amount is null or (deposit_amount >= 0 and (total is null or deposit_amount <= total)));
alter table public.orders add constraint orders_onboarding_exception_check check (
  onboarding_payment_exception_reason is null or length(btrim(onboarding_payment_exception_reason)) between 10 and 500);

-- Grandfather only access that actually exists at deployment. No fabricated
-- payment, commercial confirmation or grants based on package membership.
insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
select p.id,null,'system','onboarding_access_preexisting',jsonb_build_object('migration','#235')
from public.projects p where exists(select 1 from public.project_onboarding_access a where a.project_id=p.id);

-- Operational evidence, not package names. The production preflight must
-- enumerate and review these rows (Catalina, Sara, Mary, Kelly in the audit).
do $$ begin
  if exists(select 1 from public.projects p join public.project_entitlement_grants g on g.project_id=p.id
    where g.entitlement='whatsappRsvp' and (exists(select 1 from public.guests where slug=p.slug)
      or exists(select 1 from public.organizer_accounts where project_id=p.id or slug=p.slug)))
  then raise exception 'Review explicit WhatsApp conflict before preserving operational Novi RSVP'; end if;
end; $$;
insert into public.project_entitlement_grants(project_id,entitlement,source)
select p.id,x.entitlement,'manual-grant' from public.projects p
cross join (values ('noviRsvp'),('guestManagement')) x(entitlement)
where exists(select 1 from public.guests g where g.slug=p.slug)
   or exists(select 1 from public.organizer_accounts oa where oa.project_id=p.id or oa.slug=p.slug)
on conflict do nothing;
insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
select distinct g.project_id,null::uuid,'system','entitlements_preserved',jsonb_build_object('migration','#235','evidence','guests-or-organizer')
from public.project_entitlement_grants g join public.projects p on p.id=g.project_id
where g.entitlement='guestManagement' and (exists(select 1 from public.guests where slug=p.slug)
  or exists(select 1 from public.organizer_accounts where project_id=p.id or slug=p.slug));

create function public.onboarding_commercial_ready(p_project_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists(select 1 from public.project_activity where project_id=p_project_id and event_type='onboarding_access_preexisting')
  or exists(select 1 from public.projects p join public.orders o on o.id=p.order_id
    where p.id=p_project_id and o.status<>'cancelled' and o.total is not null and o.total>=0 and o.total::text not in ('NaN','Infinity','-Infinity') and o.confirmed_addons is not null
    and exists(select 1 from public.service_requests r where r.project_id=p.id and r.status in ('converted','in-production','delivered'))
    and (o.onboarding_payment_exception_reason is not null or
      coalesce((select sum(amount) from public.project_payments where project_id=p.id and status='confirmed'),0)>=coalesce(o.deposit_amount,o.total)))
$$;
revoke all on function public.onboarding_commercial_ready(uuid) from public,anon,authenticated;
grant execute on function public.onboarding_commercial_ready(uuid) to service_role;

-- The order row is the serialization boundary for commercial scope, payment
-- changes and token activation. Covers old issuance/rotation RPCs and direct
-- admin writes as well as the new operation.
create function public.guard_onboarding_payment() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.orders o join public.projects p on p.order_id=o.id where p.id=new.project_id for update of o;
  if new.status<>'revoked' and not public.onboarding_commercial_ready(new.project_id) then
    raise exception 'Confirmed scope and payment required';
  end if;
  return new;
end; $$;
revoke all on function public.guard_onboarding_payment() from public,anon,authenticated;
create trigger guard_onboarding_payment before insert or update of token_hash,status,revision on public.project_onboarding_access
  for each row execute function public.guard_onboarding_payment();

create function public.lock_payment_commercial_owner() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='UPDATE' and new.project_id is distinct from old.project_id then raise exception 'Payment owner cannot change'; end if;
  perform 1 from public.orders o join public.projects p on p.order_id=o.id
    where p.id=case when tg_op='DELETE' then old.project_id else new.project_id end for update of o;
  if tg_op='DELETE' then return old; end if;
  return new;
end; $$;
revoke all on function public.lock_payment_commercial_owner() from public,anon,authenticated;
create trigger lock_payment_commercial_owner before insert or update or delete on public.project_payments
  for each row execute function public.lock_payment_commercial_owner();

-- No new pre-order private intakes. Existing answers/assets remain readable
-- to administrators, pending explicit confirmation and activation.
revoke execute on function public.begin_request_intake(text,text),
  public.save_request_intake(text,integer,jsonb,text,boolean),
  public.reserve_request_intake_asset(text,uuid,text,text,integer,text),
  public.claim_request_intake_asset_delete(text,uuid),
  public.save_request_intent(text,integer,uuid,text[]),
  public.claim_expired_request_intakes(uuid) from service_role;
-- Retire conversion APIs that couple project creation, grants and token issuance.
revoke execute on function public.convert_catalog_request_to_project(uuid,uuid,text,text,uuid,text,jsonb),
  public.confirm_request_intake(uuid,uuid,text,uuid,jsonb,integer,jsonb,numeric),
  public.convert_service_request_to_project(uuid,uuid,uuid,text,text,uuid,text) from service_role;

create function public.confirm_base_invitation_request(
  p_request_id uuid,p_event_name text,p_catalog_design_id text,p_total numeric,p_deposit numeric,
  p_confirmed_addons text[],p_expected_updated_at timestamptz,p_actor_user_id uuid,
  p_intake_revision integer default null,p_event_state jsonb default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.service_requests%rowtype; d public.request_intakes%rowtype;
  cid uuid; oid uuid; pid uuid; eid uuid; v_slug text;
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
      and exists(select 1 from public.project_activity where project_id=p.id
        and event_type='project_created_from_request' and metadata->>'expected_updated_at'=p_expected_updated_at::text))
    then raise exception 'Commercial revision conflict'; end if;
    return jsonb_build_object('project_id',r.project_id,'existing',true);
  end if;
  if p_total is not null and (p_total::text in ('NaN','Infinity','-Infinity') or p_total<0 or p_total>9999999999999 or p_total<>trunc(p_total)) then raise exception 'Invalid agreed price'; end if;
  if p_deposit is not null and (p_deposit::text in ('NaN','Infinity','-Infinity') or p_deposit<0 or p_deposit>9999999999999 or p_deposit<>trunc(p_deposit)) then raise exception 'Invalid deposit'; end if;
  if r.status<>'qualified' or r.updated_at is distinct from p_expected_updated_at then raise exception 'Commercial revision conflict'; end if;
  if p_catalog_design_id is null or (r.catalog_design_id is not null and r.catalog_design_id<>p_catalog_design_id)
    or length(btrim(p_event_name)) not between 2 and 100 or p_confirmed_addons is null then raise exception 'Invalid scope'; end if;
  select * into d from public.request_intakes where request_id=r.id for update;
  if found then
    if d.status not in ('active','submitted') or d.revision is distinct from p_intake_revision
      or p_event_state->'form_answers' is distinct from d.form_answers then raise exception 'Intake revision conflict'; end if;
    if exists(select 1 from public.request_intake_assets where request_id=r.id and status<>'ready') then raise exception 'Upload pending'; end if;
  end if;
  insert into public.customers(name,email,phone) values(r.contact_name,
    case when r.contact_channel='email' then r.contact_value end,
    case when r.contact_channel='whatsapp' then r.contact_value end) returning id into cid;
  insert into public.orders(customer_id,package_id,total,deposit_amount,confirmed_addons,currency,status)
    values(cid,null,p_total,p_deposit,p_confirmed_addons,'COP','draft') returning id into oid;
  pid:=coalesce(d.future_project_id,gen_random_uuid()); v_slug:='evento-'||replace(pid::text,'-','');
  insert into public.projects(id,customer_id,order_id,package_id,template_id,project_mode,status,slug,catalog_design_id,onboarding_flow)
    values(pid,cid,oid,null,null,'shared-runtime','draft',v_slug,p_catalog_design_id,'catalog-production-v1');
  insert into public.events(project_id,slug,name,type,date,time,location,celebrant,template,form_answers,invitation_config)
    values(pid,v_slug,p_event_name,r.event_type,coalesce((p_event_state->>'date')::date,r.event_date),
      (p_event_state->>'time')::time,p_event_state->>'location',p_event_state->>'celebrant',null,
      coalesce(d.form_answers,jsonb_strip_nulls(jsonb_build_object('type',r.event_type))),coalesce(p_event_state->'invitation_config','{}'::jsonb)) returning id into eid;
  if d.request_id is not null then
    insert into public.project_assets(id,project_id,storage_path,filename,mime_type,byte_size,purpose,usage_consent_at,asset_intent,approved_alt)
      select id,pid,storage_path,filename,mime_type,byte_size,'invitation',usage_consent_at,'hero',approved_alt from public.request_intake_assets where request_id=r.id;
    delete from public.request_intake_assets where request_id=r.id;
    update public.request_intakes set status='promoted',form_answers='{}',revision=revision+1 where request_id=r.id;
  end if;
  update public.service_requests set project_id=pid,status='converted',catalog_design_id=p_catalog_design_id,
    intake_state=case when d.request_id is not null then 'promoted' else null end where id=r.id;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    values(pid,p_actor_user_id,'admin','project_created_from_request',jsonb_build_object('service_request_id',r.id,'scope_confirmed',true,'expected_updated_at',p_expected_updated_at::text,'intake_promoted',d.request_id is not null));
  return jsonb_build_object('project_id',pid,'event_id',eid,'existing',false);
end; $$;
revoke all on function public.confirm_base_invitation_request(uuid,text,text,numeric,numeric,text[],timestamptz,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.confirm_base_invitation_request(uuid,text,text,numeric,numeric,text[],timestamptz,uuid,integer,jsonb) to service_role;

create function public.activate_paid_onboarding(p_project_id uuid,p_expected_updated_at timestamptz,p_token_hash text,
  p_actor_user_id uuid,p_exception_reason text default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; a public.project_onboarding_access%rowtype; addons text[];
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  select o1.* into o from public.orders o1 join public.projects p on p.order_id=o1.id where p.id=p_project_id for update of o1;
  if not found then raise exception 'Project not found'; end if;
  if o.updated_at is distinct from p_expected_updated_at and not exists(
    select 1 from public.project_activity where project_id=p_project_id and event_type='onboarding_activated'
      and metadata->>'expected_updated_at'=p_expected_updated_at::text
      and metadata->>'activated_updated_at'=o.updated_at::text
  ) then raise exception 'Commercial revision conflict'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid token hash'; end if;
  if o.status='cancelled' or o.total is null or o.confirmed_addons is null then raise exception 'Confirmed scope and price required'; end if;
  select * into a from public.project_onboarding_access where project_id=p_project_id;
  if found and public.onboarding_commercial_ready(p_project_id) then return jsonb_build_object('revision',a.revision,'existing',true); end if;
  if p_exception_reason is not null then
    if length(btrim(p_exception_reason)) not between 10 and 500 then raise exception 'Exception reason required'; end if;
    perform set_config('novi.activation_actor',p_actor_user_id::text,true);
    update public.orders set onboarding_payment_exception_reason=btrim(p_exception_reason) where id=o.id;
  end if;
  if not public.onboarding_commercial_ready(p_project_id) then raise exception 'Insufficient confirmed payment'; end if;
  select * into a from public.project_onboarding_access where project_id=p_project_id;
  if found then return jsonb_build_object('revision',a.revision,'existing',true); end if;
  -- Deliberate internal grants remain intact. Contradictory explicit RSVP fails.
  if 'novi-rsvp'=any(o.confirmed_addons) and exists(select 1 from public.project_entitlement_grants where project_id=p_project_id and entitlement='whatsappRsvp') then raise exception 'Contradictory RSVP grants'; end if;
  insert into public.project_entitlement_grants(project_id,entitlement,source)
    select p_project_id,x.entitlement,'addon' from (values
      ('music','music'),('photo-gallery','gallery'),('animated-envelope','envelopeMotion'),
      ('novi-rsvp','noviRsvp'),('novi-rsvp','guestManagement')) x(addon,entitlement)
    where x.addon=any(o.confirmed_addons) on conflict do nothing;
  insert into public.project_onboarding_access(project_id,token_hash,issued_by)
    values(p_project_id,coalesce((select d.token_hash from public.request_intakes d join public.service_requests r on r.id=d.request_id where r.project_id=p_project_id and d.status='promoted'),p_token_hash),p_actor_user_id) returning * into a;
  update public.orders set status='deposit_paid' where id=o.id returning * into o;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    values(p_project_id,p_actor_user_id,'admin','onboarding_activated',jsonb_build_object('confirmed_addons',o.confirmed_addons,'threshold',coalesce(o.deposit_amount,o.total),'expected_updated_at',p_expected_updated_at::text,'activated_updated_at',o.updated_at::text));
  return jsonb_build_object('revision',a.revision,'existing',false,'reused_token',exists(select 1 from public.request_intakes d join public.service_requests r on r.id=d.request_id where r.project_id=p_project_id and d.status='promoted'));
end; $$;
revoke all on function public.activate_paid_onboarding(uuid,timestamptz,text,uuid,text) from public,anon,authenticated;
grant execute on function public.activate_paid_onboarding(uuid,timestamptz,text,uuid,text) to service_role;

create or replace function public.get_guest_rsvp_state(p_token text, p_slug text)
returns table (guest_name text, treatment text, cupos integer, status text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' or p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then return; end if;
  return query select g.name, g.treatment, g.cupos, g.status from public.guests g
  where g.token = p_token and g.slug = p_slug and exists (
    select 1 from public.events e left join public.projects p on p.id = e.project_id
    where coalesce(p.slug, e.slug) = p_slug and (e.project_id is null or (exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='noviRsvp') and exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='guestManagement') and not exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='whatsappRsvp')))
  );
end; $$;

create or replace function public.submit_guest_rsvp(p_token text, p_slug text, p_status text)
returns table (status text, updated_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' or p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or p_status not in ('confirmed', 'declined') then return; end if;
  return query update public.guests g set status = p_status where g.token = p_token and g.slug = p_slug and exists (
    select 1 from public.events e left join public.projects p on p.id = e.project_id
    where coalesce(p.slug, e.slug) = p_slug and (e.project_id is null or (exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='noviRsvp') and exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='guestManagement') and not exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='whatsappRsvp')))
  ) returning g.status, g.updated_at;
end; $$;

revoke execute on function public.get_guest_rsvp_state(text, text) from public, anon, authenticated;
revoke execute on function public.submit_guest_rsvp(text, text, text) from public, anon, authenticated;
grant execute on function public.get_guest_rsvp_state(text, text) to anon, authenticated;
grant execute on function public.submit_guest_rsvp(text, text, text) to anon, authenticated;

-- Rollback requires exported scope/access/grants; never infer payments.

-- Boolean-only predicate for organizer RLS, which cannot read private grants.
-- Definer access is limited to this closed result and a validated slug.
create function public.guest_management_allowed(p_slug text) returns boolean
language sql stable security definer set search_path='' as $$
  select p_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and (
    exists(select 1 from public.projects p where p.slug=p_slug
      and exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='noviRsvp')
      and exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='guestManagement')
      and not exists(select 1 from public.project_entitlement_grants where project_id=p.id and entitlement='whatsappRsvp'))
    or (not exists(select 1 from public.projects where slug=p_slug) and (exists(select 1 from public.organizer_accounts where slug=p_slug and project_id is null) or exists(select 1 from public.events where slug=p_slug and project_id is null))))
$$;
revoke all on function public.guest_management_allowed(text) from public,anon;
grant execute on function public.guest_management_allowed(text) to authenticated,service_role;
-- Restrictive policy intersects existing admin/organizer ownership policies.
create policy "guest entitlement required" on public.guests as restrictive for all to authenticated
  using (public.guest_management_allowed(slug)) with check (public.guest_management_allowed(slug));

create function public.guard_commercial_assets() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.asset_intent='gallery' and not exists(select 1 from public.project_entitlement_grants where project_id=new.project_id and entitlement='gallery') then raise exception 'Gallery grant required'; end if;
  if new.asset_intent='audio' and not exists(select 1 from public.project_entitlement_grants where project_id=new.project_id and entitlement='music') then raise exception 'Music grant required'; end if;
  if new.purpose='invitation' and exists(select 1 from public.project_onboarding_access where project_id=new.project_id) then
    perform 1 from public.orders o join public.projects p on p.order_id=o.id where p.id=new.project_id for update of o;
    if not public.onboarding_commercial_ready(new.project_id) then raise exception 'Confirmed payment required'; end if;
  end if;
  return new;
end; $$;
revoke all on function public.guard_commercial_assets() from public,anon,authenticated;
create trigger guard_commercial_assets before insert or update of asset_intent,purpose on public.project_assets
  for each row execute function public.guard_commercial_assets();

create function public.set_internal_project_grant(p_project_id uuid,p_entitlement text,p_enabled boolean,p_reason text,p_actor_user_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  perform 1 from public.orders o join public.projects p on p.order_id=o.id where p.id=p_project_id for update of o;
  if not found or length(btrim(p_reason)) not between 10 and 500 then raise exception 'Project and reason required'; end if;
  if p_enabled then insert into public.project_entitlement_grants(project_id,entitlement,source) values(p_project_id,p_entitlement,'manual-grant') on conflict do nothing;
  else delete from public.project_entitlement_grants where project_id=p_project_id and entitlement=p_entitlement and source='manual-grant'; end if;
  if exists(select 1 from public.project_entitlement_grants where project_id=p_project_id and entitlement='whatsappRsvp')
    and exists(select 1 from public.project_entitlement_grants where project_id=p_project_id and entitlement='noviRsvp') then raise exception 'Contradictory RSVP grants'; end if;
  if exists(select 1 from public.project_entitlement_grants where project_id=p_project_id and entitlement='guestManagement')
    and not exists(select 1 from public.project_entitlement_grants where project_id=p_project_id and entitlement='noviRsvp') then raise exception 'Novi RSVP required'; end if;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    values(p_project_id,p_actor_user_id,'admin','internal_entitlement_changed',jsonb_build_object('entitlement',p_entitlement,'enabled',p_enabled,'reason',btrim(p_reason)));
end; $$;
revoke all on function public.set_internal_project_grant(uuid,text,boolean,text,uuid) from public,anon,authenticated;
grant execute on function public.set_internal_project_grant(uuid,text,boolean,text,uuid) to service_role;

-- Legacy creation SQL remains readable in migration history, not callable by
-- the app. Fixture inserts and existing records are unaffected.
do $$ declare f record; begin
  for f in select oid::regprocedure as signature from pg_proc where pronamespace='public'::regnamespace
    and proname in ('create_client_project','create_direct_project','create_project_with_brief','create_project_draft') loop
    execute format('revoke execute on function %s from public,anon,authenticated,service_role', f.signature);
  end loop;
end; $$;
revoke execute on function public.issue_catalog_onboarding_access(uuid,text,text,uuid) from service_role;

-- Scope changes after activation require an explicit future commercial revision
-- operation; price/payment corrections use their existing audited owners.
create function public.keep_activated_addon_scope() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.confirmed_addons is distinct from old.confirmed_addons and exists(
    select 1 from public.projects p join public.project_onboarding_access a on a.project_id=p.id where p.order_id=new.id
  ) then raise exception 'Activated addon scope is fixed'; end if;
  return new;
end; $$;
revoke all on function public.keep_activated_addon_scope() from public,anon,authenticated;
create trigger keep_activated_addon_scope before update of confirmed_addons on public.orders
  for each row execute function public.keep_activated_addon_scope();

-- Enforce effective grants even on service-role guest and organizer writes.
-- Existing standalone invitations keep their independent organizer contract.
create function public.guard_guest_entitlement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not public.guest_management_allowed(new.slug) then raise exception 'Novi guest management grants required'; end if;
  return new;
end; $$;
revoke all on function public.guard_guest_entitlement() from public,anon,authenticated;
create trigger guard_guest_entitlement before insert or update on public.guests
  for each row execute function public.guard_guest_entitlement();
create function public.guard_organizer_entitlement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.project_id is not null and (not exists(select 1 from public.projects where id=new.project_id and slug=new.slug)
    or not public.guest_management_allowed(new.slug)) then raise exception 'Novi guest management grants required'; end if;
  return new;
end; $$;
revoke all on function public.guard_organizer_entitlement() from public,anon,authenticated;
create trigger guard_organizer_entitlement before insert or update of project_id,slug on public.organizer_accounts
  for each row execute function public.guard_organizer_entitlement();

-- Every exception write, including direct authenticated administration, records
-- its real actor. The service-only RPC supplies its authenticated admin actor.
create function public.audit_onboarding_exception() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if tg_op='INSERT' then
    if new.onboarding_payment_exception_reason is not null then raise exception 'Record exception after project creation'; end if;
    return new;
  end if;
  if new.onboarding_payment_exception_reason is not distinct from old.onboarding_payment_exception_reason then return new; end if;
  actor:=coalesce(auth.uid(),nullif(current_setting('novi.activation_actor',true),'')::uuid);
  if not novi_private.is_commercial_admin(actor) then raise exception 'Audited admin exception required'; end if;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    select p.id,actor,'admin','onboarding_payment_exception',jsonb_build_object('reason',new.onboarding_payment_exception_reason,'at',now())
    from public.projects p where p.order_id=new.id;
  return new;
end; $$;
revoke all on function public.audit_onboarding_exception() from public,anon,authenticated;
create trigger audit_onboarding_exception before insert or update of onboarding_payment_exception_reason on public.orders
  for each row execute function public.audit_onboarding_exception();

-- Application actors cannot manufacture a historical exemption in activity.
-- Only migration/DB-owner execution can identify preexisting access.
create function public.guard_preexisting_access_marker() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.event_type in ('onboarding_access_preexisting','entitlements_preserved') and current_user not in ('postgres','supabase_admin') then
    raise exception 'Historical access marker is migration-owned';
  end if;
  return new;
end; $$;
revoke all on function public.guard_preexisting_access_marker() from public,anon,authenticated;
create trigger guard_preexisting_access_marker before insert or update on public.project_activity
  for each row execute function public.guard_preexisting_access_marker();
revoke insert on public.project_onboarding_access from authenticated;

-- Private organizer/admin guest operations follow payment readiness. Public
-- RSVP still uses approved grants, preserving published invitation behavior.
create function public.private_guest_management_allowed(p_slug text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.guest_management_allowed(p_slug) and (
    not exists(select 1 from public.projects where slug=p_slug)
    or exists(select 1 from public.projects p where p.slug=p_slug and
      (public.onboarding_commercial_ready(p.id) or exists(select 1 from public.project_activity
        where project_id=p.id and event_type='entitlements_preserved' and actor_kind='system'))))
$$;
revoke all on function public.private_guest_management_allowed(text) from public,anon;
grant execute on function public.private_guest_management_allowed(text) to authenticated,service_role;
alter policy "guest entitlement required" on public.guests
  using (public.private_guest_management_allowed(slug)) with check (public.private_guest_management_allowed(slug));
