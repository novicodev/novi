-- #269: public commercial intent is never an authorization grant.
alter table public.service_requests
  add column requested_package_id uuid references public.packages(id),
  add column requested_addons text[] not null default '{}',
  add column intake_state text check (intake_state in ('draft','submitted','promoted','revoked'));
alter table public.service_requests add constraint requested_addons_allowlist check (
  requested_addons <@ array['music','photo-gallery','animated-envelope','novi-rsvp']::text[]
  and cardinality(requested_addons) <= 4
);

-- One pre-project owner, with a reserved UUID so blobs never need moving.
create table public.request_intakes (
  request_id uuid primary key references public.service_requests(id),
  future_project_id uuid not null unique default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'active' check (status in ('active','submitted','promoted','revoked')),
  expires_at timestamptz not null default now() + interval '30 days',
  revision integer not null default 0 check (revision >= 0),
  current_step text not null default 'xv-essentials',
  form_answers jsonb not null default '{}' check (jsonb_typeof(form_answers)='object'),
  created_at timestamptz not null default now()
);
create index request_intakes_expiry on public.request_intakes(expires_at) where status in ('active','submitted','revoked');
alter table public.request_intakes enable row level security;
revoke all on public.request_intakes from public,anon,authenticated;
grant select,insert,update,delete on public.request_intakes to service_role;

create table public.request_intake_assets (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.request_intakes(request_id),
  storage_path text not null unique,
  filename text not null check (length(filename) between 1 and 255),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/gif')),
  byte_size integer not null check (byte_size between 1 and 10485760),
  approved_alt text not null check (length(approved_alt) between 1 and 300),
  usage_consent_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','ready')),
  created_at timestamptz not null default now(),
  unique(request_id) -- Public intake captures only the base principal photo.
);
alter table public.request_intake_assets enable row level security;
revoke all on public.request_intake_assets from public,anon,authenticated;
grant select,insert,update,delete on public.request_intake_assets to service_role;

create function public.begin_request_intake(p_idempotency_hash text, p_token_hash text) returns uuid
language plpgsql security invoker set search_path=public as $$
declare r public.service_requests%rowtype; d public.request_intakes%rowtype;
begin
  select * into r from public.service_requests where idempotency_hash=p_idempotency_hash for update;
  if not found or r.catalog_design_id is null or r.project_id is not null then raise exception 'Unavailable'; end if;
  select * into d from public.request_intakes where request_id=r.id;
  if found then
    if d.token_hash<>p_token_hash or d.status not in ('active','submitted') or d.expires_at<=now() then raise exception 'Unavailable'; end if;
    return r.id;
  end if;
  insert into public.request_intakes(request_id,token_hash,form_answers)
    values(r.id,p_token_hash,jsonb_strip_nulls(jsonb_build_object('type',r.event_type,
      case when r.event_type='xv' then 'xvDate' else 'date' end,r.event_date)));
  update public.service_requests set intake_state='draft' where id=r.id;
  return r.id;
end; $$;

create function public.save_request_intake(p_token_hash text,p_revision integer,p_answers jsonb,p_step text,p_submit boolean default false)
returns integer language plpgsql security invoker set search_path=public as $$
declare d public.request_intakes%rowtype;
begin
  select * into d from public.request_intakes where token_hash=p_token_hash for update;
  if not found or d.status not in ('active','submitted') or d.expires_at<=now() then raise exception 'Unavailable'; end if;
  if d.status='submitted' and p_submit then return d.revision; end if;
  if d.status<>'active' then raise exception 'Unavailable'; end if;
  if d.revision<>p_revision then raise exception 'Revision conflict'; end if;
  if jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>32768 then raise exception 'Invalid answers'; end if;
  if p_submit and exists(select 1 from public.request_intake_assets where request_id=d.request_id and status='pending') then raise exception 'Upload pending'; end if;
  update public.request_intakes set form_answers=p_answers,current_step=p_step,revision=revision+1,
    status=case when p_submit then 'submitted' else 'active' end,
    expires_at=case when p_submit then now()+interval '90 days' else expires_at end
    where request_id=d.request_id;
  if p_submit then update public.service_requests set intake_state='submitted' where id=d.request_id; end if;
  return d.revision+1;
end; $$;

-- Every asset mutation locks the same owner as promotion. Pending reservations
-- count against quota and prevent conversion during an in-flight upload.
create function public.reserve_request_intake_asset(p_token_hash text,p_asset_id uuid,p_filename text,p_mime text,p_size integer,p_alt text)
returns text language plpgsql security invoker set search_path=public as $$
declare d public.request_intakes%rowtype; path text;
begin
  select * into d from public.request_intakes where token_hash=p_token_hash for update;
  if not found or d.status<>'active' or d.expires_at<=now() then raise exception 'Unavailable'; end if;
  path := 'projects/'||d.future_project_id||'/assets/'||p_asset_id||'.'||case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' when 'image/gif' then 'gif' else 'invalid' end;
  insert into public.request_intake_assets(id,request_id,storage_path,filename,mime_type,byte_size,approved_alt,usage_consent_at)
    values(p_asset_id,d.request_id,path,p_filename,p_mime,p_size,p_alt,now());
  return path;
end; $$;

-- Atomic promotion: grant confirmation is admin-only, requested intent remains
-- historical commercial data. No public RPC creates an order or project.
create function public.confirm_request_intake(p_request_id uuid,p_package_id uuid,p_event_name text,p_actor_user_id uuid,p_grants jsonb,p_revision integer,p_event_state jsonb,p_agreed_total numeric default null)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare r public.service_requests%rowtype; d public.request_intakes%rowtype; cid uuid; oid uuid; eid uuid; slug text;
begin
  select * into r from public.service_requests where id=p_request_id for update;
  if not found then raise exception 'Unavailable'; end if;
  if r.project_id is not null then return jsonb_build_object('project_id',r.project_id,'existing',true); end if;
  if r.status<>'qualified' or p_actor_user_id is null then raise exception 'Admin confirmation required'; end if;
  select * into d from public.request_intakes where request_id=r.id for update;
  if not found or d.status<>'submitted' or d.expires_at<=now() then raise exception 'Intake must be submitted'; end if;
  if d.revision<>p_revision or p_event_state->'form_answers' is distinct from d.form_answers then raise exception 'Revision conflict'; end if;
  if exists(select 1 from public.request_intake_assets where request_id=r.id and status<>'ready') then raise exception 'Upload pending'; end if;
  if not exists(select 1 from public.packages where id=p_package_id) or p_agreed_total<0 then raise exception 'Invalid commercial confirmation'; end if;
  insert into public.customers(name,email,phone) values(r.contact_name,case when r.contact_channel='email' then r.contact_value end,case when r.contact_channel='whatsapp' then r.contact_value end) returning id into cid;
  insert into public.orders(customer_id,package_id,total,currency,status) values(cid,p_package_id,p_agreed_total,'COP','draft') returning id into oid;
  slug := 'evento-'||replace(d.future_project_id::text,'-','');
  insert into public.projects(id,customer_id,order_id,package_id,template_id,project_mode,status,slug,catalog_design_id,onboarding_flow)
    values(d.future_project_id,cid,oid,p_package_id,null,'shared-runtime','draft',slug,r.catalog_design_id,'catalog-production-v1');
  insert into public.events(project_id,slug,name,type,date,time,location,celebrant,template,form_answers,invitation_config)
    values(d.future_project_id,slug,left(p_event_name,100),r.event_type,(p_event_state->>'date')::date,(p_event_state->>'time')::time,p_event_state->>'location',p_event_state->>'celebrant',null,d.form_answers,p_event_state->'invitation_config') returning id into eid;
  insert into public.project_entitlement_grants(project_id,entitlement,source)
    select d.future_project_id,value->>'entitlement',value->>'source' from jsonb_array_elements(p_grants) on conflict do nothing;
  insert into public.project_assets(id,project_id,storage_path,filename,mime_type,byte_size,purpose,usage_consent_at,asset_intent,approved_alt)
    select id,d.future_project_id,storage_path,filename,mime_type,byte_size,'invitation',usage_consent_at,'hero',approved_alt from public.request_intake_assets where request_id=r.id;
  delete from public.request_intake_assets where request_id=r.id;
  insert into public.project_onboarding_access(project_id,token_hash,issued_by,current_step)
    values(d.future_project_id,d.token_hash,p_actor_user_id,'revisar');
  update public.request_intakes set status='promoted',form_answers='{}',revision=revision+1 where request_id=r.id;
  update public.service_requests set project_id=d.future_project_id,status='converted',intake_state='promoted' where id=r.id;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata)
    values(d.future_project_id,p_actor_user_id,'admin','project_created_from_request',jsonb_build_object('service_request_id',r.id,'intake_promoted',true));
  return jsonb_build_object('project_id',d.future_project_id,'event_id',eid,'existing',false);
end; $$;

revoke all on function public.begin_request_intake(text,text), public.save_request_intake(text,integer,jsonb,text,boolean), public.reserve_request_intake_asset(text,uuid,text,text,integer,text), public.confirm_request_intake(uuid,uuid,text,uuid,jsonb,integer,jsonb,numeric) from public,anon,authenticated;
grant execute on function public.begin_request_intake(text,text), public.save_request_intake(text,integer,jsonb,text,boolean), public.reserve_request_intake_asset(text,uuid,text,text,integer,text), public.confirm_request_intake(uuid,uuid,text,uuid,jsonb,integer,jsonb,numeric) to service_role;
-- Rollback: revert code first, export pre-project answers/assets and commercial
-- intent, revoke public access, then remove new RPCs/tables/columns. Do not delete
-- promoted projects or blobs. Existing legacy requests/access remain compatible.

create function public.claim_request_intake_asset_delete(p_token_hash text,p_asset_id uuid)
returns text language plpgsql security invoker set search_path=public as $$
declare d public.request_intakes%rowtype; path text;
begin
  select * into d from public.request_intakes where token_hash=p_token_hash for update;
  if not found or d.status<>'active' or d.expires_at<=now() then raise exception 'Unavailable'; end if;
  update public.request_intake_assets set status='pending' where id=p_asset_id and request_id=d.request_id returning storage_path into path;
  if path is null then raise exception 'Unavailable'; end if;
  return path;
end; $$;
revoke all on function public.claim_request_intake_asset_delete(text,uuid) from public,anon,authenticated;
grant execute on function public.claim_request_intake_asset_delete(text,uuid) to service_role;

create function public.revoke_request_intake(p_request_id uuid,p_actor_user_id uuid)
returns void language plpgsql security invoker set search_path=public as $$
begin
  if p_actor_user_id is null then raise exception 'Admin required'; end if;
  perform 1 from public.service_requests where id=p_request_id for update;
  update public.request_intakes set status='revoked',revision=revision+1 where request_id=p_request_id and status in ('active','submitted');
  if found then update public.service_requests set intake_state='revoked' where id=p_request_id; end if;
end; $$;
revoke all on function public.revoke_request_intake(uuid,uuid) from public,anon,authenticated;
grant execute on function public.revoke_request_intake(uuid,uuid) to service_role;

-- Legacy converters cannot bypass promotion and strand pre-project data.
create function public.guard_request_intake_conversion() returns trigger
language plpgsql security invoker set search_path=public as $$
begin
  if old.project_id is null and new.project_id is not null and exists (
    select 1 from public.request_intakes where request_id=new.id and status<>'promoted'
  ) then raise exception 'Use intake confirmation'; end if;
  return new;
end; $$;
revoke all on function public.guard_request_intake_conversion() from public,anon,authenticated;
create trigger guard_request_intake_conversion before update of project_id on public.service_requests
  for each row execute function public.guard_request_intake_conversion();

-- Daily worker claims expired drafts; promotion checks expiry under row lock.
-- Revocation happens before Storage deletion so a failed cleanup is retryable.
create function public.claim_expired_request_intakes(p_request_id uuid default null)
returns table(request_id uuid, storage_paths text[]) language plpgsql security invoker set search_path=public as $$
begin
  return query with claimed as (
    update public.request_intakes d set status='revoked',revision=revision+1
    where d.request_id in (select q.request_id from public.request_intakes q
      where q.expires_at<=now() and q.status in ('active','submitted','revoked')
      and (p_request_id is null or q.request_id=p_request_id)
      and not exists(select 1 from public.request_intake_assets a where a.request_id=q.request_id and a.status='pending' and a.created_at>now()-interval '1 hour')
      and (q.form_answers<>'{}' or exists(select 1 from public.request_intake_assets a where a.request_id=q.request_id))
      order by q.expires_at limit 50 for update skip locked)
    returning d.request_id
  ) select c.request_id,coalesce(array_agg(a.storage_path) filter(where a.storage_path is not null),'{}')
    from claimed c left join public.request_intake_assets a on a.request_id=c.request_id group by c.request_id;
end; $$;
revoke all on function public.claim_expired_request_intakes(uuid) from public,anon,authenticated;
grant execute on function public.claim_expired_request_intakes(uuid) to service_role;

create function public.save_request_intent(p_token_hash text,p_revision integer,p_package_id uuid,p_addons text[])
returns integer language plpgsql security invoker set search_path=public as $$
declare rid uuid; d public.request_intakes%rowtype;
begin
  select request_id into rid from public.request_intakes where token_hash=p_token_hash;
  perform 1 from public.service_requests where id=rid for update;
  select * into d from public.request_intakes where request_id=rid for update;
  if not found or d.status<>'active' or d.expires_at<=now() then raise exception 'Unavailable'; end if;
  if d.revision<>p_revision then raise exception 'Revision conflict'; end if;
  update public.service_requests set requested_package_id=p_package_id,requested_addons=p_addons where id=rid;
  update public.request_intakes set revision=revision+1 where request_id=rid;
  return d.revision+1;
end; $$;
revoke all on function public.save_request_intent(text,integer,uuid,text[]) from public,anon,authenticated;
grant execute on function public.save_request_intent(text,integer,uuid,text[]) to service_role;
