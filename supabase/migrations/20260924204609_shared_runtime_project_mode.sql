-- Shared Runtime project mode. Existing projects remain legacy by default;
-- new Shared Runtime projects are explicit and never receive a template.
alter table public.projects add column if not exists project_mode text not null default 'legacy-template';
alter table public.projects alter column template_id drop not null;
alter table public.projects drop constraint if exists projects_project_mode_template_check;
alter table public.projects add constraint projects_project_mode_template_check check (
  (project_mode = 'shared-runtime' and template_id is null) or
  (project_mode = 'legacy-template' and template_id is not null)
);

-- The legacy public route still needs a template key. Shared Runtime reads only
-- published_runtime, so a nullable legacy key must not remove its public row.
create or replace view public.published_invitations
with (security_invoker = true) as
select p.slug, e.published_config, t.definition_ref as template_key, p.id as project_id,
       e.id as event_id, e.published_runtime
from public.projects p
join public.events e on e.project_id = p.id
left join public.templates t on t.id = p.template_id
where e.status = 'published'
union all
select ev.slug, ev.published_config, ev.template, null::uuid, ev.id, ev.published_runtime
from public.events ev where ev.status = 'published' and ev.project_id is null;
grant select on public.published_invitations to anon, authenticated;

drop function if exists public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text);
create function public.create_client_project(
  p_project_id uuid, p_customer_name text, p_customer_email text, p_customer_phone text,
  p_package_id uuid, p_template_id uuid, p_form_answers jsonb,
  p_brief_definition_id text, p_brief_definition_version integer, p_brief_content jsonb,
  p_asset_paths text[], p_idempotency_hash text, p_project_mode text default 'legacy-template'
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_customer_id uuid; v_order_id uuid; v_event_id uuid; v_slug text; v_existing jsonb; v_price numeric;
begin
  select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash;
  if v_existing is not null then return v_existing; end if;
  if p_project_mode not in ('shared-runtime', 'legacy-template') then raise exception 'Invalid project mode'; end if;
  if not exists (select 1 from public.packages where id = p_package_id) then raise exception 'Invalid package_id: %', p_package_id; end if;
  if p_project_mode = 'legacy-template' then
    if not exists (select 1 from public.package_templates where package_id = p_package_id and template_id = p_template_id) then raise exception 'Invalid package/template selection'; end if;
  elsif p_template_id is not null then raise exception 'Shared Runtime projects cannot select a template'; end if;
  if jsonb_typeof(p_form_answers) is distinct from 'object' or jsonb_typeof(p_brief_content) is distinct from 'object' then raise exception 'Project inputs must be jsonb objects'; end if;
  if coalesce(array_length(p_asset_paths, 1), 0) > 5 then raise exception 'Too many assets: max 5'; end if;
  insert into public.customers(name, email, phone) values (p_customer_name, p_customer_email, p_customer_phone) returning id into v_customer_id;
  select coalesce(price, 0) into v_price from public.packages where id = p_package_id;
  insert into public.orders(customer_id, package_id, total) values (v_customer_id, p_package_id, v_price) returning id into v_order_id;
  v_slug := coalesce(nullif(rtrim(left(lower(regexp_replace(p_customer_name, '[^a-zA-Z0-9]+', '-', 'g')), 40), '-'), ''), 'evento') || '-' || substr(replace(p_project_id::text, '-', ''), 1, 8);
  insert into public.projects(id, customer_id, order_id, package_id, template_id, project_mode, status, slug)
  values (p_project_id, v_customer_id, v_order_id, p_package_id, p_template_id, p_project_mode, 'draft', v_slug);
  insert into public.events(project_id, slug, name, form_answers) values (p_project_id, v_slug, left(coalesce(nullif(p_customer_name, ''), 'Evento'), 100), p_form_answers) returning id into v_event_id;
  insert into public.project_briefs(project_id, definition_id, definition_version, revision, title, summary, content)
  values (p_project_id, p_brief_definition_id, p_brief_definition_version, 0, coalesce(p_brief_content->>'title', ''), coalesce(p_brief_content->>'summary', ''), p_brief_content);
  if coalesce(array_length(p_asset_paths, 1), 0) > 0 then insert into public.project_assets(project_id, storage_path, filename, mime_type, byte_size)
    select p_project_id, path, split_part(path, '/', array_length(string_to_array(path, '/'), 1)), 'application/octet-stream', 0 from unnest(p_asset_paths) path; end if;
  insert into public.project_activity(project_id, actor_user_id, actor_kind, event_type, metadata) values (p_project_id, null, 'client', 'project_created', jsonb_build_object('slug', v_slug, 'client_onboarding', true, 'project_mode', p_project_mode));
  v_existing := jsonb_build_object('project_id', p_project_id, 'event_id', v_event_id, 'slug', v_slug);
  insert into public.client_onboarding_submissions(idempotency_hash, project_id, result) values (p_idempotency_hash, p_project_id, v_existing);
  return v_existing;
exception when unique_violation then select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash; if v_existing is not null then return v_existing; end if; raise;
end; $$;
revoke execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text, text) from public, anon, authenticated;
grant execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text, text) to service_role;

-- The direct-admin and request-conversion RPCs accept the same explicit mode.
-- They retain legacy validation only when legacy-template was selected.
drop function if exists public.convert_service_request_to_project(uuid, uuid, uuid, text, text, uuid);
create function public.convert_service_request_to_project(p_request_id uuid, p_package_id uuid, p_template_id uuid, p_event_name text, p_token_hash text, p_actor_user_id uuid, p_project_mode text default 'legacy-template') returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_request public.service_requests%rowtype; v_customer_id uuid; v_order_id uuid; v_project_id uuid := gen_random_uuid(); v_event_id uuid; v_slug text; v_template_ref text; v_price numeric;
begin
  select * into v_request from public.service_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_request.project_id is not null then return jsonb_build_object('project_id', v_request.project_id, 'existing', true); end if;
  if v_request.status <> 'qualified' or p_actor_user_id is null then raise exception 'Request must be qualified and actor is required'; end if;
  select price into v_price from public.packages where id = p_package_id; if not found then raise exception 'Invalid package_id'; end if;
  if p_project_mode = 'legacy-template' then select definition_ref into v_template_ref from public.templates t join public.package_templates pt on pt.template_id = t.id where t.id = p_template_id and pt.package_id = p_package_id; if not found then raise exception 'Invalid package/template selection'; end if;
  elsif p_project_mode <> 'shared-runtime' or p_template_id is not null then raise exception 'Invalid shared-runtime template selection'; end if;
  insert into public.customers(name, email, phone) values (v_request.contact_name, case when v_request.contact_channel = 'email' then v_request.contact_value end, case when v_request.contact_channel = 'whatsapp' then v_request.contact_value end) returning id into v_customer_id;
  insert into public.orders(customer_id, package_id, total, currency, status) values (v_customer_id, p_package_id, coalesce(v_price,0), 'COP', 'draft') returning id into v_order_id;
  v_slug := coalesce(nullif(trim(both '-' from lower(regexp_replace(v_request.contact_name || '-' || v_request.event_type, '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'evento') || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  insert into public.projects(id, customer_id, order_id, package_id, template_id, project_mode, status, slug) values (v_project_id, v_customer_id, v_order_id, p_package_id, p_template_id, p_project_mode, 'draft', v_slug);
  insert into public.events(project_id, slug, name, type, date, template, form_answers, invitation_config) values (v_project_id, v_slug, left(p_event_name,100), v_request.event_type, v_request.event_date, v_template_ref, jsonb_strip_nulls(jsonb_build_object('type',v_request.event_type,'eventDate',v_request.event_date)), '{}') returning id into v_event_id;
  insert into public.project_onboarding_access(project_id, token_hash, issued_by) values (v_project_id, p_token_hash, p_actor_user_id);
  update public.service_requests set project_id=v_project_id,status='converted' where id=p_request_id;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata) values (v_project_id,p_actor_user_id,'admin','project_created_from_request',jsonb_build_object('service_request_id',p_request_id,'project_mode',p_project_mode));
  return jsonb_build_object('project_id',v_project_id,'event_id',v_event_id,'existing',false);
end; $$;
revoke execute on function public.convert_service_request_to_project(uuid, uuid, uuid, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.convert_service_request_to_project(uuid, uuid, uuid, text, text, uuid, text) to service_role;

drop function if exists public.create_direct_project(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text);
create function public.create_direct_project(
  p_customer_id uuid, p_order_id uuid, p_package_id uuid, p_template_id uuid,
  p_slug text, p_brief_title text, p_brief_summary text, p_definition_id text,
  p_definition_version integer, p_form_answers jsonb, p_brief_content jsonb,
  p_actor_user_id uuid, p_reason text, p_project_mode text default 'legacy-template'
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare v_project_id uuid; v_event_id uuid; v_event_slug text; v_customer_name text;
begin
  if p_reason is null or length(btrim(p_reason)) < 10 or length(p_reason) > 500 then raise exception 'Operational reason is required'; end if;
  if not exists (select 1 from public.customers where id=p_customer_id) or not exists (select 1 from public.orders where id=p_order_id) or not exists (select 1 from public.packages where id=p_package_id) then raise exception 'Invalid project references'; end if;
  if p_project_mode = 'legacy-template' then if not exists (select 1 from public.package_templates where package_id=p_package_id and template_id=p_template_id) then raise exception 'Invalid package/template selection'; end if;
  elsif p_project_mode <> 'shared-runtime' or p_template_id is not null then raise exception 'Invalid shared-runtime template selection'; end if;
  if jsonb_typeof(p_form_answers) is distinct from 'object' or jsonb_typeof(p_brief_content) is distinct from 'object' then raise exception 'Project inputs must be jsonb objects'; end if;
  insert into public.projects(customer_id,order_id,package_id,template_id,project_mode,status,slug) values (p_customer_id,p_order_id,p_package_id,p_template_id,p_project_mode,'draft',p_slug) returning id into v_project_id;
  v_event_slug := coalesce(nullif(rtrim(left(lower(regexp_replace(p_slug,'[^a-zA-Z0-9]+','-','g')),40),'-'),''),'evento') || '-' || substr(replace(v_project_id::text,'-',''),1,8);
  select name into v_customer_name from public.customers where id=p_customer_id;
  insert into public.events(project_id,slug,name,form_answers) values (v_project_id,v_event_slug,left(coalesce(nullif(v_customer_name,''),'Evento'),100),p_form_answers) returning id into v_event_id;
  insert into public.project_briefs(project_id,definition_id,definition_version,revision,title,summary,content) values (v_project_id,p_definition_id,p_definition_version,0,p_brief_title,p_brief_summary,p_brief_content);
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata) values (v_project_id,p_actor_user_id,'admin','project_created_directly',jsonb_build_object('slug',p_slug,'reason',btrim(p_reason),'project_mode',p_project_mode));
  return jsonb_build_object('project_id',v_project_id,'event_id',v_event_id,'slug',p_slug);
end; $$;
revoke execute on function public.create_direct_project(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_direct_project(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text, text) to service_role;

drop function if exists public.create_project_with_brief(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid);
create function public.create_project_with_brief(
  p_customer_id uuid, p_order_id uuid, p_package_id uuid, p_template_id uuid,
  p_slug text, p_brief_title text, p_brief_summary text, p_definition_id text,
  p_definition_version integer, p_form_answers jsonb default '{}',
  p_brief_content jsonb default '{}', p_actor_user_id uuid default null,
  p_project_mode text default 'legacy-template'
) returns jsonb language plpgsql security invoker set search_path = public as $$
begin
  if p_actor_user_id is null then raise exception 'p_actor_user_id is required when no authenticated session'; end if;
  return public.create_direct_project(
    p_customer_id, p_order_id, p_package_id, p_template_id, p_slug,
    p_brief_title, p_brief_summary, p_definition_id, p_definition_version,
    p_form_answers, p_brief_content, p_actor_user_id,
    'Project created through brief RPC', p_project_mode
  );
end; $$;
revoke execute on function public.create_project_with_brief(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text) from public, anon;
grant execute on function public.create_project_with_brief(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid, text) to service_role, authenticated;

-- Rollback: restore template_id NOT NULL only after all shared-runtime rows are
-- removed, restore the inner join view, then reinstate the prior RPC signatures.
