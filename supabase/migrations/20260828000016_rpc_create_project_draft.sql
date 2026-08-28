-- Migration: RPC create_project_draft — atomic draft creation (WU-4)
-- SDD change: sprint1-sales-machine — WU-4
-- Depends on: 20260828000011..20260828000015 (customers/orders/projects/events RLS)
-- Pattern: design.md §2b (slug collision sequence) + §4 (RPC execute grants).
--
-- SECURITY INVOKER (Decision #1 / design §1 — minimum privilege): the function
-- does NOT escalate; it runs with the caller's privileges. The only caller is the
-- service-role server client (bypassrls), so inserts into private tables succeed
-- without RLS interference. `execute` is REVOKED from anon/public below;
-- `set search_path = public` prevents search-path hijack (same as 00025000002).
--
-- NOTE (deviation, completed in apply): events.slug/name are NOT NULL with no
-- defaults, so the event insert must supply them. The event slug derives from
-- the project slug + a short project-id fragment (never collides with a legacy
-- event slug); public routing for new projects uses projects.slug anyway.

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
  p_invitation_config jsonb
) returns jsonb
language plpgsql
security invoker  -- Decision #1: no escalation; service-role caller bypasses RLS; execute revoked from anon/public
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
  -- 1. Validate template exists and get definition_ref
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

  -- 4. Create customer
  insert into customers (name, email, phone)
  values (p_customer_name, p_customer_email, p_customer_phone)
  returning id into v_customer_id;

  -- 5. Create order (draft, price snapshot from package)
  insert into orders (customer_id, package_id, total, currency, status)
  select v_customer_id, p_package_id, p.price, 'COP', 'draft'
  from packages p where id = p_package_id
  returning id into v_order_id;

  -- 6. Generate slug with collision retry (mirrors generateUniqueProjectSlug)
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

  -- 7. Create event (draft)
  -- events.slug/name are NOT NULL without defaults → derived here. The event
  -- slug keeps the project slug readable plus an 8-hex project-id fragment so
  -- it can never clash with a legacy event's slug (legacy slugs are also
  -- unique on events.slug). Trimmed + coalesced to satisfy the events slug
  -- regex (^[a-z0-9]+(?:-[a-z0-9]+)*$) and its 3-60 char length CHECK.
  v_event_slug := coalesce(nullif(rtrim(left(v_slug, 40), '-'), ''), 'evento')
                  || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  v_event_name := left(coalesce(nullif(p_event_celebrant, ''), p_customer_name), 100);
  insert into events (project_id, slug, name, type, celebrant, date, time, location, invitation_config)
  values (v_project_id, v_event_slug, v_event_name, p_event_type, p_event_celebrant, p_event_date, p_event_time, p_event_location, p_invitation_config)
  returning id into v_event_id;

  -- 8. Return summary
  return jsonb_build_object(
    'project_id', v_project_id,
    'event_id', v_event_id,
    'slug', v_slug
  );
end;
$$;

-- Execute grants (Design §4 — minimum privilege)
-- Revoke from anon/public (never reachable from browser)
revoke execute on function public.create_project_draft(
  text, text, text, uuid, uuid, text, text, date, time, text, jsonb
) from anon, public;

-- Grant to service_role (Server Action uses this client) and authenticated (admin ops)
grant execute on function public.create_project_draft(
  text, text, text, uuid, uuid, text, text, date, time, text, jsonb
) to service_role, authenticated;

-- Rollback (down):
--   revoke execute on function public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb) from service_role, authenticated;
--   drop function if exists public.create_project_draft(text, text, text, uuid, uuid, text, text, date, time, text, jsonb);
--   (a fresh create would restore the default PUBLIC execute grant — re-run the
--    revoke block above after re-creating the function)