-- Migration: RPC create_project_draft v2 — additive p_form_answers + template fix (WU-1)
-- SDD change: event-onboarding — WU-1 (Slice 1)
-- Depends on: 20260828000016 (v1 RPC), 20260829000017 (events.form_answers)
--
-- v2 changes vs v1 (commercial-hierarchy R2 + event-management R3, design D7):
--   + `p_form_answers jsonb DEFAULT '{}'` — ADDITIVE param at the END of the
--     signature; the v1 11-arg signature is DROPPED so no overload ambiguity
--     remains and v1 callers keep resolving to v2 through the default.
--   + `events.template = v_template_ref` — TEMPLATE FIX: project events now
--     carry the SELECTED template's `definition_ref` (resolved from
--     projects.template_id → templates.definition_ref) instead of NULL, so the
--     admin list/editor and public resolution use the correct template.
--   + inserts `events.form_answers` from the caller-supplied param.
-- Unchanged: SECURITY INVOKER (pg_proc.prosecdef = f) + `set search_path =
-- public`; the single transaction (customer→order→project→event, all-or-
-- nothing, slug-suffix retry on unique_violation 23505); the RPC does NOT
-- transform answers — the Server Action passes the already-derived
-- `p_invitation_config` (transform is the ONLY writer of C, ADR-0008).

-- Drop the v1 signature (11 args) — replaced by v2 below.
drop function if exists public.create_project_draft(
  text, text, text, uuid, uuid, text, text, date, time, text, jsonb
);

create or replace function public.create_project_draft(
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_package_id uuid,
  p_template_id uuid,
  p_event_type text,
  p_event_celebrant text,
  p_event_date date,
  p_event_time time,
  p_event_location text,
  p_invitation_config jsonb,
  p_form_answers jsonb default '{}'
) returns jsonb
language plpgsql
security invoker  -- Decision #1 / commercial-hierarchy R2: no escalation; prosecdef = f
set search_path = public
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
  v_event_name text;
begin
  -- 1. Validate template exists and get definition_ref (template fix source)
  select definition_ref into v_template_ref
  from templates where id = p_template_id;
  if v_template_ref is null then
    raise exception 'Invalid template_id: %', p_template_id;
  end if;

  -- 2. Validate package exists
  if not exists (select 1 from packages where id = p_package_id) then
    raise exception 'Invalid package_id: %', p_package_id;
  end if;

  -- 3. Validate package_template mapping
  if not exists (
    select 1 from package_templates
    where package_id = p_package_id and template_id = p_template_id
  ) then
    raise exception 'Template % not available in package %', p_template_id, p_package_id;
  end if;

  -- 4. Validate p_form_answers shape (PR1 hardening): events.form_answers is
  -- the CANONICAL answers tree (ADR-0008) — only a jsonb object may land
  -- there. An array or scalar is a caller bug and must fail loudly instead of
  -- persisting a non-object blob. jsonb_typeof(NULL) IS NULL, so `is distinct
  -- from 'object'` also catches an explicit NULL.
  if jsonb_typeof(p_form_answers) is distinct from 'object' then
    raise exception 'p_form_answers must be a jsonb object';
  end if;

  -- 5. Create customer
  insert into customers (name, email, phone)
  values (p_customer_name, p_customer_email, p_customer_phone)
  returning id into v_customer_id;

  -- 6. Create order (draft, price snapshot from package)
  insert into orders (customer_id, package_id, total, currency, status)
  select v_customer_id, p_package_id, p.price, 'COP', 'draft'
  from packages p where id = p_package_id
  returning id into v_order_id;

  -- 7. Generate slug with collision retry (mirrors generateUniqueProjectSlug)
  -- NOTE: lower() MUST run BEFORE the regex — [^a-z0-9] is case-sensitive, so
  -- uppercased letters would otherwise be treated as separators (same order as
  -- the TS generateSlug: toLowerCase() → strip → collapse).
  v_base := lower(regexp_replace(regexp_replace(lower(p_customer_name || '-' || p_event_type), '[^a-z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  if v_base = '' then v_base := 'evento'; end if;
  v_slug := v_base;
  loop
    begin
      insert into projects (customer_id, order_id, package_id, template_id, status, slug)
      values (v_customer_id, v_order_id, p_package_id, p_template_id, 'draft', v_slug)
      returning id into v_project_id;
      exit;  -- success
    exception when unique_violation then
      v_attempt := v_attempt + 1;
      v_slug := v_base || '-' || v_attempt;
    end;
  end loop;

  -- 8. Create event (draft) — template fix + canonical answers blob
  -- events.slug/name are NOT NULL without defaults → derived here. The event
  -- slug keeps the project slug readable plus an 8-hex project-id fragment so
  -- it can never clash with a legacy event's slug.
  v_event_slug := coalesce(nullif(rtrim(left(v_slug, 40), '-'), ''), 'evento')
                  || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  v_event_name := left(coalesce(nullif(p_event_celebrant, ''), p_customer_name), 100);
  insert into events (project_id, slug, name, type, celebrant, date, time, location, template, invitation_config, form_answers)
  values (v_project_id, v_event_slug, v_event_name, p_event_type, p_event_celebrant, p_event_date, p_event_time, p_event_location, v_template_ref, p_invitation_config, p_form_answers)
  returning id into v_event_id;

  -- 9. Return summary
  return jsonb_build_object(
    'project_id', v_project_id,
    'event_id', v_event_id,
    'slug', v_slug
  );
end;
$$;

-- Execute grants re-verified for the v2 signature (commercial-hierarchy R2):
-- revoked from anon/public (never reachable from the browser), granted ONLY to
-- service_role (Server Action) + authenticated (admin ops).
revoke execute on function public.create_project_draft(
  text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb
) from anon, public;

grant execute on function public.create_project_draft(
  text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb
) to service_role, authenticated;

-- Rollback (down) — restores the v1 signature + grants:
--   revoke execute on function public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb) from service_role, authenticated;
--   drop function if exists public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb, jsonb);
--   (re-run migration 20260828000016 verbatim to restore the v1 signature,
--    its revoke/grant block and its rollback comment — 00016 is unchanged)