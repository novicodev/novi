-- Private request conversion and project onboarding.

alter table public.service_requests
  drop constraint if exists service_requests_status_check;
alter table public.service_requests
  add constraint service_requests_status_check
  check (status in ('new', 'contacted', 'qualified', 'converted', 'in-production', 'delivered', 'rejected'));
alter table public.service_requests
  add column if not exists project_id uuid references public.projects(id) on delete set null;
create unique index if not exists service_requests_project_id_unique
  on public.service_requests(project_id) where project_id is not null;

alter table public.project_activity add column if not exists actor_kind text;
update public.project_activity pa
set actor_kind = case
  when pa.metadata->>'client_onboarding' = 'true' then 'client'
  when exists (
    select 1 from auth.users u
    where u.id = pa.actor_user_id
      and u.raw_app_meta_data->>'role' = 'admin'
  ) then 'admin'
  else 'legacy'
end
where actor_kind is null;
alter table public.project_activity alter column actor_user_id drop not null;
alter table public.project_activity alter column actor_kind set not null;
alter table public.project_activity
  add constraint project_activity_actor_kind_check
  check (actor_kind in ('admin', 'client', 'system', 'legacy')) not valid;
alter table public.project_activity
  add constraint project_activity_actor_identity_check
  check (
    (actor_kind = 'admin' and actor_user_id is not null) or
    (actor_kind in ('client', 'system') and actor_user_id is null) or
    actor_kind = 'legacy'
  ) not valid;

create table public.project_onboarding_access (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  status text not null default 'active' check (status in ('active', 'completed', 'revoked')),
  revision integer not null default 0 check (revision >= 0),
  current_step text,
  wizard_definition_id text,
  wizard_definition_version integer,
  issued_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  completed_at timestamptz,
  reopened_at timestamptz,
  rotated_at timestamptz,
  revoked_at timestamptz
);
create index project_onboarding_access_status_idx
  on public.project_onboarding_access(status);
alter table public.project_onboarding_access enable row level security;
revoke all on public.project_onboarding_access from anon, authenticated, public;
grant select, insert, update on public.project_onboarding_access to authenticated;
create policy "project onboarding admin select" on public.project_onboarding_access
  for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "project onboarding admin insert" on public.project_onboarding_access
  for insert to authenticated
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "project onboarding admin update" on public.project_onboarding_access
  for update to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

create or replace function public.convert_service_request_to_project(
  p_request_id uuid,
  p_package_id uuid,
  p_template_id uuid,
  p_event_name text,
  p_token_hash text,
  p_actor_user_id uuid
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_request public.service_requests%rowtype;
  v_customer_id uuid;
  v_order_id uuid;
  v_project_id uuid := gen_random_uuid();
  v_event_id uuid;
  v_slug text;
  v_template_ref text;
  v_price numeric;
begin
  select * into v_request from public.service_requests
    where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_request.project_id is not null then
    return jsonb_build_object('project_id', v_request.project_id, 'existing', true);
  end if;
  if v_request.status <> 'qualified' then raise exception 'Request must be qualified'; end if;
  if p_actor_user_id is null then raise exception 'Actor required'; end if;
  select t.definition_ref, p.price into v_template_ref, v_price
    from public.templates t
    join public.package_templates pt on pt.template_id = t.id
    join public.packages p on p.id = pt.package_id
    where t.id = p_template_id and p.id = p_package_id;
  if not found then raise exception 'Invalid package/template selection'; end if;

  insert into public.customers(name, email, phone)
  values (
    v_request.contact_name,
    case when v_request.contact_channel = 'email' then v_request.contact_value end,
    case when v_request.contact_channel = 'whatsapp' then v_request.contact_value end
  ) returning id into v_customer_id;
  insert into public.orders(customer_id, package_id, total, currency, status)
  values (v_customer_id, p_package_id, coalesce(v_price, 0), 'COP', 'draft')
  returning id into v_order_id;
  v_slug := coalesce(nullif(trim(both '-' from lower(regexp_replace(v_request.contact_name || '-' || v_request.event_type, '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'evento')
    || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  insert into public.projects(id, customer_id, order_id, package_id, template_id, status, slug)
  values (v_project_id, v_customer_id, v_order_id, p_package_id, p_template_id, 'draft', v_slug);
  insert into public.events(project_id, slug, name, type, date, template, form_answers, invitation_config)
  values (v_project_id, v_slug, left(p_event_name, 100), v_request.event_type,
          v_request.event_date, v_template_ref,
          jsonb_strip_nulls(jsonb_build_object('type', v_request.event_type, 'eventDate', v_request.event_date)), '{}')
  returning id into v_event_id;
  insert into public.project_onboarding_access(project_id, token_hash, issued_by)
  values (v_project_id, p_token_hash, p_actor_user_id);
  update public.service_requests set project_id = v_project_id, status = 'converted'
    where id = p_request_id;
  insert into public.project_activity(project_id, actor_user_id, actor_kind, event_type, metadata)
  values (v_project_id, p_actor_user_id, 'admin', 'project_created_from_request',
          jsonb_build_object('service_request_id', p_request_id));
  return jsonb_build_object('project_id', v_project_id, 'event_id', v_event_id, 'existing', false);
end;
$$;
revoke execute on function public.convert_service_request_to_project(uuid, uuid, uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.convert_service_request_to_project(uuid, uuid, uuid, text, text, uuid) to service_role;

-- Existing writers are updated to satisfy the new audit contract.
create or replace function public.handle_project_activity_actor_kind()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.actor_kind is null then
    -- Old writers do not carry trustworthy origin metadata. Preserve their
    -- actor id without claiming that it represents a human administrator.
    new.actor_kind := case when new.actor_user_id is null then 'system' else 'legacy' end;
  end if;
  return new;
end;
$$;
create trigger project_activity_actor_kind_default
before insert on public.project_activity
for each row execute function public.handle_project_activity_actor_kind();

create or replace function public.complete_project_onboarding(
  p_access_id uuid,
  p_expected_revision integer
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_access public.project_onboarding_access%rowtype;
  v_project_status text;
begin
  select * into v_access from public.project_onboarding_access
    where id = p_access_id for update;
  if not found then raise exception 'Onboarding access not found'; end if;
  if v_access.status = 'completed' then
    return jsonb_build_object('project_id', v_access.project_id, 'revision', v_access.revision, 'existing', true);
  end if;
  if v_access.status <> 'active' then raise exception 'Onboarding access is not active'; end if;
  if v_access.revision <> p_expected_revision then raise exception 'Revision conflict'; end if;
  select status into v_project_status from public.projects where id = v_access.project_id for update;
  if v_project_status = 'draft' then
    update public.projects set status = 'ready', updated_at = now() where id = v_access.project_id;
  end if;
  update public.project_onboarding_access
    set status = 'completed', revision = revision + 1, completed_at = now(), updated_at = now()
    where id = p_access_id;
  insert into public.project_activity(project_id, actor_user_id, actor_kind, event_type, metadata)
  values (v_access.project_id, null, 'client', 'client_onboarding_completed',
          jsonb_build_object('source', 'onboarding', 'onboarding_access_id', p_access_id));
  return jsonb_build_object('project_id', v_access.project_id, 'revision', v_access.revision + 1, 'existing', false);
end;
$$;
revoke execute on function public.complete_project_onboarding(uuid, integer) from public, anon, authenticated;
grant execute on function public.complete_project_onboarding(uuid, integer) to service_role;

create or replace function public.save_project_onboarding_checkpoint(
  p_access_id uuid,
  p_expected_revision integer,
  p_current_step text,
  p_event_id uuid,
  p_event_state jsonb default null,
  p_brief_content jsonb default null
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_access public.project_onboarding_access%rowtype;
  v_brief_revision integer;
begin
  select * into v_access from public.project_onboarding_access where id = p_access_id for update;
  if not found or v_access.status <> 'active' then raise exception 'Onboarding access unavailable'; end if;
  if v_access.revision <> p_expected_revision then raise exception 'Revision conflict'; end if;
  if not exists (select 1 from public.events where id = p_event_id and project_id = v_access.project_id) then
    raise exception 'Event does not belong to onboarding project';
  end if;
  if p_event_state is not null then
    if jsonb_typeof(p_event_state) is distinct from 'object' then raise exception 'Invalid event state'; end if;
    update public.events set
      form_answers = p_event_state->'form_answers',
      celebrant = p_event_state->>'celebrant',
      date = nullif(p_event_state->>'date', '')::date,
      time = nullif(p_event_state->>'time', '')::time,
      location = p_event_state->>'location',
      invitation_config = p_event_state->'invitation_config',
      updated_at = now()
    where id = p_event_id;
  end if;
  if p_brief_content is not null then
    if jsonb_typeof(p_brief_content) is distinct from 'object' then raise exception 'Invalid brief'; end if;
    select revision into v_brief_revision from public.project_briefs where project_id = v_access.project_id for update;
    insert into public.project_briefs(project_id, definition_id, definition_version, revision, title, summary, content)
    values (v_access.project_id, 'brief-v2', 2, coalesce(v_brief_revision + 1, 0),
            p_brief_content->>'title', p_brief_content->>'summary', p_brief_content)
    on conflict (project_id) do update set
      definition_id = excluded.definition_id,
      definition_version = excluded.definition_version,
      revision = excluded.revision,
      title = excluded.title,
      summary = excluded.summary,
      content = excluded.content,
      updated_at = now();
  end if;
  update public.project_onboarding_access set
    revision = revision + 1, current_step = p_current_step,
    last_used_at = now(), updated_at = now()
  where id = p_access_id;
  return jsonb_build_object('revision', v_access.revision + 1);
end;
$$;
revoke execute on function public.save_project_onboarding_checkpoint(uuid, integer, text, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_project_onboarding_checkpoint(uuid, integer, text, uuid, jsonb, jsonb) to service_role;

create or replace function public.create_direct_project(
  p_customer_id uuid, p_order_id uuid, p_package_id uuid, p_template_id uuid,
  p_slug text, p_brief_title text, p_brief_summary text,
  p_definition_id text, p_definition_version integer,
  p_form_answers jsonb, p_brief_content jsonb, p_actor_user_id uuid,
  p_reason text
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare v_result jsonb;
begin
  if p_reason is null or length(btrim(p_reason)) < 10 or length(p_reason) > 500 then
    raise exception 'Operational reason is required';
  end if;
  v_result := public.create_project_with_brief(
    p_customer_id, p_order_id, p_package_id, p_template_id, p_slug,
    p_brief_title, p_brief_summary, p_definition_id, p_definition_version,
    p_form_answers, p_brief_content, p_actor_user_id
  );
  insert into public.project_activity(project_id, actor_user_id, actor_kind, event_type, metadata)
  values ((v_result->>'project_id')::uuid, p_actor_user_id, 'admin', 'project_created_directly',
          jsonb_build_object('reason', btrim(p_reason)));
  return v_result;
end;
$$;
revoke execute on function public.create_direct_project(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.create_direct_project(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text) to service_role;
