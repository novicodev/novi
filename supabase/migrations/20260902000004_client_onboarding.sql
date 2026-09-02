-- Migration: client onboarding server/RPC/storage (072 slice 3)
-- SDD change: 072-client-onboarding — tasks 3.3
-- Depends on: 20260831000001 (project_brief_collaboration) + 20260902000003
-- Creates: client_onboarding_submissions (idempotency), RPC create_client_project
-- RLS: deny-by-default; RPC service_role only (anon/public/authenticated revoked); bucket project-assets stays private/admin-only

-- ── Idempotency table ─────────────────────────────────────────────────────
create table if not exists public.client_onboarding_submissions (
  id uuid primary key default gen_random_uuid(),
  idempotency_hash text not null unique,
  project_id uuid references public.projects(id) on delete set null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.client_onboarding_submissions enable row level security;

revoke all on public.client_onboarding_submissions from anon, authenticated;
-- No grants to anon/authenticated — table is service_role only via RPC (fail closed)
-- Explicit revoke of public is handled below

revoke all on public.client_onboarding_submissions from public;

-- No policies for anon/authenticated — RLS deny-by-default (no rows)
-- Service role bypasses RLS

-- ── RPC create_client_project (atomic transaction) ───────────────────────
-- Security invoker (pg_proc.prosecdef = f) + search_path = public
-- Only service_role may execute — anon/public/authenticated explicitly revoked.
-- Flow: idempotency check → reference checks (customer/order/package/template/junction) → inserts
-- customer→order→project→event(form_answers+projection)→brief(content revision 0)→assets→activity
-- Any failure leaves no partial rows (transaction) — storage orphans are cleaned by the action layer.

create or replace function public.create_client_project(
  p_project_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_package_id uuid,
  p_template_id uuid,
  p_form_answers jsonb,
  p_brief_definition_id text,
  p_brief_definition_version integer,
  p_brief_content jsonb,
  p_asset_paths text[],
  p_idempotency_hash text
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order_id uuid;
  v_event_id uuid;
  v_event_slug text;
  v_event_base text;
  v_existing jsonb;
  v_result jsonb;
begin
  -- Idempotency: return original result if hash already seen
  select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash;
  if v_existing is not null then
    return v_existing;
  end if;

  -- Reference checks (fail closed, run under caller's RLS via SECURITY INVOKER but service_role bypasses)
  if not exists (select 1 from public.packages where id = p_package_id) then
    raise exception 'Invalid package_id: %', p_package_id;
  end if;
  if not exists (select 1 from public.templates where id = p_template_id) then
    raise exception 'Invalid template_id: %', p_template_id;
  end if;
  if not exists (select 1 from public.package_templates where package_id = p_package_id and template_id = p_template_id) then
    raise exception 'Template % not available in package %', p_template_id, p_package_id;
  end if;
  if jsonb_typeof(p_form_answers) is distinct from 'object' then
    raise exception 'p_form_answers must be a jsonb object';
  end if;
  if jsonb_typeof(p_brief_content) is distinct from 'object' then
    raise exception 'p_brief_content must be a jsonb object';
  end if;
  if p_asset_paths is not null and array_length(p_asset_paths, 1) is not null and array_length(p_asset_paths, 1) > 5 then
    raise exception 'Too many assets: max 5';
  end if;

  -- Create customer
  insert into public.customers (name, email, phone)
  values (p_customer_name, p_customer_email, p_customer_phone)
  returning id into v_customer_id;

  -- Create order (price snapshot from packages.total/price)
  declare
    v_package_price numeric;
  begin
    select price into v_package_price from public.packages where id = p_package_id;
    v_package_price := coalesce(v_package_price, 0);
    insert into public.orders (customer_id, package_id, total)
    values (v_customer_id, p_package_id, v_package_price)
    returning id into v_order_id;
  end;

  -- Create project (slug derived from customer name + project id fragment)
  -- We reuse the same slug derivation as create_project_with_brief: project slug is unique
  -- Generate a safe slug from customer name
  v_event_base := lower(regexp_replace(regexp_replace(lower(p_customer_name), '[^a-z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  if v_event_base = '' then v_event_base := 'evento'; end if;
  v_event_slug := coalesce(nullif(rtrim(left(v_event_base, 40), '-'), ''), 'evento') || '-' || substr(replace(p_project_id::text, '-', ''), 1, 8);
  -- project slug: use v_event_slug base without suffix? simpler use p_customer_name slug + fragment
  declare
    v_project_slug text;
  begin
    v_project_slug := coalesce(nullif(rtrim(left(v_event_base, 40), '-'), ''), 'evento') || '-' || substr(replace(p_project_id::text, '-', ''), 1, 8);
    insert into public.projects (id, customer_id, order_id, package_id, template_id, status, slug)
    values (p_project_id, v_customer_id, v_order_id, p_package_id, p_template_id, 'draft', v_project_slug);
  end;

  -- Create event with form_answers
  insert into public.events (project_id, slug, name, form_answers)
  values (p_project_id, v_event_slug, left(coalesce(nullif(p_customer_name, ''), 'Evento'), 100), p_form_answers)
  returning id into v_event_id;

  -- Create brief (revision 0)
  insert into public.project_briefs (project_id, definition_id, definition_version, revision, title, summary, content)
  values (
    p_project_id,
    p_brief_definition_id,
    p_brief_definition_version,
    0,
    coalesce(p_brief_content->>'title', ''),
    coalesce(p_brief_content->>'summary', ''),
    p_brief_content
  );

  -- Create asset metadata rows (storage objects already uploaded by action layer)
  if p_asset_paths is not null and array_length(p_asset_paths, 1) > 0 then
    insert into public.project_assets (project_id, storage_path, filename, mime_type, byte_size)
    select p_project_id, path, split_part(path, '/', array_length(string_to_array(path, '/'), 1)), 'application/octet-stream', 0
    from unnest(p_asset_paths) as path;
  end if;

  -- Creation activity
  insert into public.project_activity (project_id, actor_user_id, event_type, metadata)
  values (p_project_id, coalesce(auth.uid(), p_project_id), 'project_created', jsonb_build_object('slug', v_event_slug, 'client_onboarding', true));

  v_result := jsonb_build_object('project_id', p_project_id, 'event_id', v_event_id, 'slug', v_event_slug);

  -- Record idempotency
  insert into public.client_onboarding_submissions (idempotency_hash, project_id, result)
  values (p_idempotency_hash, p_project_id, v_result);

  return v_result;
exception when unique_violation then
  -- Race on idempotency_hash: return existing
  select result into v_existing from public.client_onboarding_submissions where idempotency_hash = p_idempotency_hash;
  if v_existing is not null then
    return v_existing;
  end if;
  raise;
end;
$$;

-- Grants: explicit deny for anon/public/authenticated, allow only service_role
revoke execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text) from anon, public, authenticated;
grant execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text) to service_role;

-- Rollback (down):
--   revoke execute on function public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text) from service_role;
--   drop function if exists public.create_client_project(uuid, text, text, text, uuid, uuid, jsonb, text, integer, jsonb, text[], text);
--   drop table if exists public.client_onboarding_submissions;
