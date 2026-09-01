-- Migration: project brief + collaboration foundation (PR1 Slice 1)
-- SDD change: novi-project-brief-collaboration — tasks 1.3
-- Depends on: 20260829000019 (rpc_create_project_draft_v2)
-- Creates: project_briefs, project_tasks, project_activity, project_assets,
--          project_invitation_implementations, RPC create_project_with_brief
-- RLS: admin-only (app_metadata.role = 'admin') on all new tables
-- Storage: project-assets bucket (admin-only, private)

-- ── project_briefs ────────────────────────────────────────────────────────
-- One current brief per project (PK = project_id). definition_id/version
-- identify the schema; revision is the optimistic-concurrency counter.
create table if not exists public.project_briefs (
  project_id uuid primary key references public.projects(id) on delete cascade,
  definition_id text not null,
  definition_version integer not null,
  revision integer not null default 0,
  title text,
  summary text,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_briefs_definition
  on public.project_briefs (definition_id, definition_version);

-- ── project_tasks ─────────────────────────────────────────────────────────
create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'done', 'cancelled')),
  assignee_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_tasks_project
  on public.project_tasks (project_id);

create trigger trg_project_tasks_updated_at
  before update on public.project_tasks
  for each row execute function public.set_updated_at();

-- ── project_activity ──────────────────────────────────────────────────────
-- Append-only audit log. No UPDATE/DELETE policies; no update trigger.
create table if not exists public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_user_id uuid not null,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists idx_project_activity_project
  on public.project_activity (project_id, occurred_at desc);

-- ── project_assets ────────────────────────────────────────────────────────
create table if not exists public.project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null,
  filename text not null,
  mime_type text not null,
  byte_size integer not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_assets_project
  on public.project_assets (project_id);

-- ── project_invitation_implementations ────────────────────────────────────
-- Astro-neutral metadata: kind is 'astro' or 'novi'.
create table if not exists public.project_invitation_implementations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  kind text not null check (kind in ('astro', 'novi')),
  route_ref text,
  deployment_ref text,
  actor_user_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_implementations_project
  on public.project_invitation_implementations (project_id);

create trigger trg_project_implementations_updated_at
  before update on public.project_invitation_implementations
  for each row execute function public.set_updated_at();

-- ── updated_at trigger for project_briefs ─────────────────────────────────
create trigger trg_project_briefs_updated_at
  before update on public.project_briefs
  for each row execute function public.set_updated_at();

-- ── RLS + grants (admin-only, fail-closed) ───────────────────────────────
-- Pattern: revoke all from anon/authenticated, grant all to authenticated,
-- admin-only policy via app_metadata.role = 'admin' (same as events/orders).

-- project_briefs
alter table public.project_briefs enable row level security;
revoke all on public.project_briefs from anon, authenticated;
grant all on public.project_briefs to authenticated;

drop policy if exists "project_briefs admin all" on public.project_briefs;
create policy "project_briefs admin all"
  on public.project_briefs for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- project_tasks
alter table public.project_tasks enable row level security;
revoke all on public.project_tasks from anon, authenticated;
grant all on public.project_tasks to authenticated;

drop policy if exists "project_tasks admin all" on public.project_tasks;
create policy "project_tasks admin all"
  on public.project_tasks for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- project_activity (append-only via RLS: SELECT + INSERT only)
alter table public.project_activity enable row level security;
revoke all on public.project_activity from anon, authenticated;
grant select, insert on public.project_activity to authenticated;

drop policy if exists "project_activity admin select" on public.project_activity;
create policy "project_activity admin select"
  on public.project_activity for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "project_activity admin insert" on public.project_activity;
create policy "project_activity admin insert"
  on public.project_activity for insert
  to authenticated
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- project_assets
alter table public.project_assets enable row level security;
revoke all on public.project_assets from anon, authenticated;
grant all on public.project_assets to authenticated;

drop policy if exists "project_assets admin all" on public.project_assets;
create policy "project_assets admin all"
  on public.project_assets for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- project_invitation_implementations
alter table public.project_invitation_implementations enable row level security;
revoke all on public.project_invitation_implementations from anon, authenticated;
grant all on public.project_invitation_implementations to authenticated;

drop policy if exists "project_implementations admin all" on public.project_invitation_implementations;
create policy "project_implementations admin all"
  on public.project_invitation_implementations for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ── Storage bucket (project-assets, private) ──────────────────────────────
-- Admin-only bucket for project-owned assets. Path containment is enforced
-- server-side (never trust client paths). Contained under projects/{id}/...
insert into storage.buckets (id, name, public)
  values ('project-assets', 'project-assets', false)
  on conflict (id) do nothing;

-- Storage RLS: admin-only access to project-assets bucket
-- (existing invitation-assets bucket is unchanged)
drop policy if exists "project_assets_admin_access" on storage.objects;
create policy "project_assets_admin_access"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'project-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'project-assets'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- ── RPC create_project_with_brief (atomic create, audit CRITICAL-1) ────────
-- Single transaction: Project + Event(form_answers) + ProjectBrief + Activity,
-- all-or-nothing. Mirrors the create_project_draft v2 pattern:
--   - SECURITY INVOKER (pg_proc.prosecdef = f) + `set search_path = public`
--   - Fail-closed reference checks (customer/order/package/template/mapping)
--   - jsonb object-shape validation (same hardening as v2's p_form_answers)
--   - Does NOT transform answers — a fresh draft event keeps the
--     invitation_config '{}' default until the transform runs (ADR-0008).
-- The Server Action gates on admin (requireAdminGate) and passes the actor;
-- direct authenticated callers are still denied by the admin-only RLS on
-- every table the function touches (SECURITY INVOKER, fail closed).
create or replace function public.create_project_with_brief(
  p_customer_id uuid,
  p_order_id uuid,
  p_package_id uuid,
  p_template_id uuid,
  p_slug text,
  p_brief_title text,
  p_brief_summary text,
  p_definition_id text,
  p_definition_version integer,
  p_form_answers jsonb default '{}',
  p_brief_content jsonb default '{}',
  p_actor_user_id uuid default null
) returns jsonb
language plpgsql
security invoker  -- no escalation; prosecdef = f (same as create_project_draft v2)
set search_path = public
as $$
declare
  v_project_id uuid;
  v_event_id uuid;
  v_event_base text;
  v_event_slug text;
  v_customer_name text;
  v_actor_user_id uuid;
begin
  -- 1. Fail-closed reference checks (run under the caller's RLS)
  if not exists (select 1 from customers where id = p_customer_id) then
    raise exception 'Invalid customer_id: %', p_customer_id;
  end if;
  if not exists (select 1 from orders where id = p_order_id) then
    raise exception 'Invalid order_id: %', p_order_id;
  end if;
  if not exists (select 1 from packages where id = p_package_id) then
    raise exception 'Invalid package_id: %', p_package_id;
  end if;
  if not exists (select 1 from templates where id = p_template_id) then
    raise exception 'Invalid template_id: %', p_template_id;
  end if;
  if not exists (
    select 1 from package_templates
    where package_id = p_package_id and template_id = p_template_id
  ) then
    raise exception 'Template % not available in package %', p_template_id, p_package_id;
  end if;

  -- 2. jsonb object-shape validation (same hardening as create_project_draft v2)
  if jsonb_typeof(p_form_answers) is distinct from 'object' then
    raise exception 'p_form_answers must be a jsonb object';
  end if;
  if jsonb_typeof(p_brief_content) is distinct from 'object' then
    raise exception 'p_brief_content must be a jsonb object';
  end if;

  -- 3. Brief boundary: title/summary required at save time (definition brief-v1)
  if p_brief_title is null or length(btrim(p_brief_title)) = 0 then
    raise exception 'p_brief_title is required';
  end if;
  if p_brief_summary is null or length(btrim(p_brief_summary)) = 0 then
    raise exception 'p_brief_summary is required';
  end if;

  -- 4. Actor for the creation activity entry: the explicit param wins;
  --    the authenticated session is the fallback (service_role has no JWT).
  v_actor_user_id := coalesce(p_actor_user_id, auth.uid());
  if v_actor_user_id is null then
    raise exception 'p_actor_user_id is required when no authenticated session';
  end if;

  -- 5. Create project (draft) — caller-supplied slug, unique index enforced
  insert into projects (customer_id, order_id, package_id, template_id, status, slug)
  values (p_customer_id, p_order_id, p_package_id, p_template_id, 'draft', p_slug)
  returning id into v_project_id;

  -- 6. Create event (draft) with canonical form_answers. The event slug is
  --    derived from the normalized project slug plus an 8-hex project-id
  --    fragment (never clashes with legacy event slugs); the event name comes
  --    from the customer (events.slug/name are NOT NULL without defaults).
  v_event_base := lower(regexp_replace(regexp_replace(lower(p_slug), '[^a-z0-9]+', '-', 'g'), '^-|-$', '', 'g'));
  if v_event_base = '' then v_event_base := 'evento'; end if;
  v_event_slug := coalesce(nullif(rtrim(left(v_event_base, 40), '-'), ''), 'evento')
                  || '-' || substr(replace(v_project_id::text, '-', ''), 1, 8);
  select name into v_customer_name from customers where id = p_customer_id;
  insert into events (project_id, slug, name, form_answers)
  values (v_project_id, v_event_slug,
          left(coalesce(nullif(v_customer_name, ''), 'Evento'), 100),
          p_form_answers)
  returning id into v_event_id;

  -- 7. Create the initial project brief (revision 0, one row per project)
  insert into project_briefs
    (project_id, definition_id, definition_version, revision, title, summary, content)
  values (v_project_id, p_definition_id, p_definition_version, 0,
          p_brief_title, p_brief_summary, p_brief_content);

  -- 8. Creation activity entry (append-only audit log)
  insert into project_activity (project_id, actor_user_id, event_type, metadata)
  values (v_project_id, v_actor_user_id, 'project_created',
          jsonb_build_object('slug', p_slug));

  -- 9. Return summary (same shape as create_project_draft v2)
  return jsonb_build_object(
    'project_id', v_project_id,
    'event_id', v_event_id,
    'slug', p_slug
  );
end;
$$;

-- Grants (same convention as create_project_draft v2): execute revoked from
-- anon/public (never reachable from the browser), granted ONLY to
-- service_role (Server Action) + authenticated (direct admin ops — the
-- admin-only RLS on every touched table still denies non-admin callers
-- because the function is SECURITY INVOKER).
revoke execute on function public.create_project_with_brief(
  uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid
) from anon, public;

grant execute on function public.create_project_with_brief(
  uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid
) to service_role, authenticated;

-- Rollback (down):
--   revoke execute on function public.create_project_with_brief(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid) from service_role, authenticated;
--   drop function if exists public.create_project_with_brief(uuid, uuid, uuid, uuid, text, text, text, text, integer, jsonb, jsonb, uuid);
--   drop policy if exists "project_assets_admin_access" on storage.objects;
--   delete from storage.buckets where id = 'project-assets';
--   drop policy if exists "project_implementations admin all" on public.project_invitation_implementations;
--   drop policy if exists "project_assets admin all" on public.project_assets;
--   drop policy if exists "project_activity admin insert" on public.project_activity;
--   drop policy if exists "project_activity admin select" on public.project_activity;
--   drop policy if exists "project_tasks admin all" on public.project_tasks;
--   drop policy if exists "project_briefs admin all" on public.project_briefs;
--   drop table if exists public.project_invitation_implementations;
--   drop table if exists public.project_assets;
--   drop table if exists public.project_activity;
--   drop table if exists public.project_tasks;
--   drop table if exists public.project_briefs;
