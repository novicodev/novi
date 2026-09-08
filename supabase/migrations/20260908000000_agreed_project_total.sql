-- Migration: make orders.total the agreed project price
-- Issue: #103
--
-- Preflight for production before applying:
--   select order_id, count(*) from public.projects group by order_id having count(*) > 1;
-- This migration intentionally raises rather than guessing a backfill if an
-- order is already shared by multiple projects.

alter table public.orders
  alter column total drop not null;

do $$
begin
  if exists (select 1 from public.orders where currency <> 'COP') then
    raise exception 'orders contains a non-COP currency; resolve it before applying the agreed-price contract';
  end if;

  if exists (select 1 from public.orders where total < 0) then
    raise exception 'orders contains a negative total; resolve it before applying the agreed-price contract';
  end if;

  if exists (
    select 1
    from public.projects
    group by order_id
    having count(*) > 1
  ) then
    raise exception 'projects.order_id has duplicates; resolve them before applying the one-order-per-project contract';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_total_nonnegative_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_total_nonnegative_check check (total is null or total >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_currency_cop_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_currency_cop_check check (currency = 'COP');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_order_id_unique'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_order_id_unique unique (order_id);
  end if;
end;
$$;

-- The catalog is a suggestion only. A new project has no agreed price until an
-- administrator explicitly sets one, so the conversion path must persist NULL.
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
begin
  select * into v_request from public.service_requests
    where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_request.project_id is not null then
    return jsonb_build_object('project_id', v_request.project_id, 'existing', true);
  end if;
  if v_request.status <> 'qualified' then raise exception 'Request must be qualified'; end if;
  if p_actor_user_id is null then raise exception 'Actor required'; end if;
  select t.definition_ref into v_template_ref
    from public.templates t
    join public.package_templates pt on pt.template_id = t.id
    where t.id = p_template_id and pt.package_id = p_package_id;
  if not found then raise exception 'Invalid package/template selection'; end if;

  insert into public.customers(name, email, phone)
  values (
    v_request.contact_name,
    case when v_request.contact_channel = 'email' then v_request.contact_value end,
    case when v_request.contact_channel = 'whatsapp' then v_request.contact_value end
  ) returning id into v_customer_id;
  insert into public.orders(customer_id, package_id, total, currency, status)
  values (v_customer_id, p_package_id, null, 'COP', 'draft')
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

create or replace function public.set_project_agreed_total(
  p_project_id uuid,
  p_total numeric,
  p_actor_user_id uuid
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_order_id uuid;
  v_previous_total numeric;
begin
  if p_project_id is null then raise exception 'Project required'; end if;
  if p_actor_user_id is null then raise exception 'Actor required'; end if;
  if p_total is not null and p_total < 0 then raise exception 'Agreed total cannot be negative'; end if;

  select order_id into v_order_id
    from public.projects
    where id = p_project_id
    for update;
  if not found then raise exception 'Project not found'; end if;

  select total into v_previous_total
    from public.orders
    where id = v_order_id
    for update;
  if not found then raise exception 'Project order not found'; end if;

  if v_previous_total is not distinct from p_total then
    return jsonb_build_object('project_id', p_project_id, 'total', p_total, 'changed', false);
  end if;

  update public.orders set total = p_total where id = v_order_id;
  insert into public.project_activity(project_id, actor_user_id, actor_kind, event_type, metadata)
  values (
    p_project_id,
    p_actor_user_id,
    'admin',
    'project_agreed_total_set',
    jsonb_build_object('previous_total', v_previous_total, 'new_total', p_total, 'currency', 'COP')
  );
  return jsonb_build_object('project_id', p_project_id, 'total', p_total, 'changed', true);
end;
$$;

revoke execute on function public.set_project_agreed_total(uuid, numeric, uuid) from public, anon, authenticated;
grant execute on function public.set_project_agreed_total(uuid, numeric, uuid) to service_role;

-- Legacy internal creation keeps its public signature, but a package selection
-- no longer constitutes an agreed amount.
create or replace function public.create_project_draft(
  p_customer_name text, p_customer_email text, p_customer_phone text,
  p_package_id uuid, p_template_id uuid, p_event_type text,
  p_event_celebrant text, p_event_date date, p_event_time time,
  p_event_location text, p_invitation_config jsonb,
  p_form_answers jsonb default '{}'
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order_id uuid;
  v_project_id uuid;
  v_event_id uuid;
  v_slug text;
  v_base text;
  v_attempt int := 1;
  v_template_ref text;
  v_event_slug text;
begin
  select definition_ref into v_template_ref from public.templates where id = p_template_id;
  if v_template_ref is null then raise exception 'Invalid template_id: %', p_template_id; end if;
  if not exists (select 1 from public.packages where id = p_package_id) then raise exception 'Invalid package_id: %', p_package_id; end if;
  if not exists (select 1 from public.package_templates where package_id = p_package_id and template_id = p_template_id) then raise exception 'Template % not available in package %', p_template_id, p_package_id; end if;
  if jsonb_typeof(p_form_answers) is distinct from 'object' then raise exception 'p_form_answers must be a jsonb object'; end if;

  insert into public.customers(name, email, phone) values (p_customer_name, p_customer_email, p_customer_phone) returning id into v_customer_id;
  insert into public.orders(customer_id, package_id, total, currency, status) values (v_customer_id, p_package_id, null, 'COP', 'draft') returning id into v_order_id;
  v_base := lower(regexp_replace(regexp_replace(lower(p_customer_name || '-' || p_event_type), '[^a-z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  if v_base = '' then v_base := 'evento'; end if;
  v_slug := v_base;
  loop
    begin
      insert into public.projects(customer_id, order_id, package_id, template_id, status, slug)
      values (v_customer_id, v_order_id, p_package_id, p_template_id, 'draft', v_slug)
      returning id into v_project_id;
      exit;
    exception when unique_violation then
      v_attempt := v_attempt + 1;
      v_slug := v_base || '-' || v_attempt;
    end;
  end loop;
  v_event_slug := coalesce(nullif(rtrim(left(v_slug, 40), '-'), ''), 'evento') || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  insert into public.events(project_id, slug, name, type, celebrant, date, time, location, template, invitation_config, form_answers)
  values (v_project_id, v_event_slug, left(coalesce(nullif(p_event_celebrant, ''), p_customer_name), 100), p_event_type, p_event_celebrant, p_event_date, p_event_time, p_event_location, v_template_ref, p_invitation_config, p_form_answers)
  returning id into v_event_id;
  return jsonb_build_object('project_id', v_project_id, 'event_id', v_event_id, 'slug', v_slug);
end;
$$;

-- Client onboarding likewise records an unknown total instead of coercing a
-- nullable catalog price to zero.
create or replace function public.create_client_project(
  p_project_id uuid, p_customer_name text, p_customer_email text,
  p_customer_phone text, p_package_id uuid, p_template_id uuid,
  p_form_answers jsonb, p_brief_definition_id text,
  p_brief_definition_version integer, p_brief_content jsonb,
  p_asset_paths text[], p_idempotency_hash text
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order_id uuid;
  v_event_id uuid;
  v_base text;
  v_slug text;
  v_existing jsonb;
  v_result jsonb;
begin
  select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash;
  if v_existing is not null then return v_existing; end if;
  if not exists (select 1 from public.packages where id = p_package_id) then raise exception 'Invalid package_id: %', p_package_id; end if;
  if not exists (select 1 from public.templates where id = p_template_id) then raise exception 'Invalid template_id: %', p_template_id; end if;
  if not exists (select 1 from public.package_templates where package_id = p_package_id and template_id = p_template_id) then raise exception 'Template % not available in package %', p_template_id, p_package_id; end if;
  if jsonb_typeof(p_form_answers) is distinct from 'object' then raise exception 'p_form_answers must be a jsonb object'; end if;
  if jsonb_typeof(p_brief_content) is distinct from 'object' then raise exception 'p_brief_content must be a jsonb object'; end if;
  if p_asset_paths is not null and coalesce(array_length(p_asset_paths, 1), 0) > 5 then raise exception 'Too many assets: max 5'; end if;

  insert into public.customers(name, email, phone) values (p_customer_name, p_customer_email, p_customer_phone) returning id into v_customer_id;
  insert into public.orders(customer_id, package_id, total) values (v_customer_id, p_package_id, null) returning id into v_order_id;
  v_base := lower(regexp_replace(regexp_replace(lower(p_customer_name), '[^a-z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  if v_base = '' then v_base := 'evento'; end if;
  v_slug := coalesce(nullif(rtrim(left(v_base, 40), '-'), ''), 'evento') || '-' || substr(replace(p_project_id::text, '-', ''), 1, 8);
  insert into public.projects(id, customer_id, order_id, package_id, template_id, status, slug) values (p_project_id, v_customer_id, v_order_id, p_package_id, p_template_id, 'draft', v_slug);
  insert into public.events(project_id, slug, name, form_answers) values (p_project_id, v_slug, left(coalesce(nullif(p_customer_name, ''), 'Evento'), 100), p_form_answers) returning id into v_event_id;
  insert into public.project_briefs(project_id, definition_id, definition_version, revision, title, summary, content)
  values (p_project_id, p_brief_definition_id, p_brief_definition_version, 0, coalesce(p_brief_content->>'title', ''), coalesce(p_brief_content->>'summary', ''), p_brief_content);
  if p_asset_paths is not null and array_length(p_asset_paths, 1) > 0 then
    insert into public.project_assets(project_id, storage_path, filename, mime_type, byte_size)
    select p_project_id, path, split_part(path, '/', array_length(string_to_array(path, '/'), 1)), 'application/octet-stream', 0 from unnest(p_asset_paths) as path;
  end if;
  insert into public.project_activity(project_id, actor_user_id, event_type, metadata)
  values (p_project_id, coalesce(auth.uid(), p_project_id), 'project_created', jsonb_build_object('slug', v_slug, 'client_onboarding', true));
  v_result := jsonb_build_object('project_id', p_project_id, 'event_id', v_event_id, 'slug', v_slug);
  insert into public.client_onboarding_submissions(idempotency_hash, project_id, result) values (p_idempotency_hash, p_project_id, v_result);
  return v_result;
exception when unique_violation then
  select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash;
  if v_existing is not null then return v_existing; end if;
  raise;
end;
$$;

revoke execute on function public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb) from anon, public;
grant execute on function public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb) to service_role, authenticated;
revoke execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text) from anon, public, authenticated;
grant execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text) to service_role;

-- Rollback (down):
--   revoke execute on function public.set_project_agreed_total(uuid, numeric, uuid) from service_role;
--   drop function if exists public.set_project_agreed_total(uuid, numeric, uuid);
--   alter table public.projects drop constraint if exists projects_order_id_unique;
--   alter table public.orders drop constraint if exists orders_currency_cop_check;
--   alter table public.orders drop constraint if exists orders_total_nonnegative_check;
--   alter table public.orders alter column total set not null;
