-- Migration: private-first RLS for customers/orders/projects + published_invitations view
-- SDD change: sprint1-sales-machine — WU-2
-- Depends on: 20260828000011..20260828000014
-- Pattern: design.md §4 "Private tables". anon gets NO table-level grant; only
-- admins (app_metadata.role='admin') act via the authenticated admin policy.
-- `projects` additionally exposes 4 columns to anon, restricted to published rows,
-- so the secure `published_invitations` view can resolve public slugs. The view
-- projects ONLY published_config (never invitation_config / draft_config).

-- ── customers (private) ─────────────────────────────────────────────────────────
alter table public.customers enable row level security;

revoke all on public.customers from anon, authenticated;
grant all on public.customers to authenticated;

drop policy if exists "customers admin all" on public.customers;
create policy "customers admin all"
  on public.customers for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ── orders (private) ────────────────────────────────────────────────────────────
alter table public.orders enable row level security;

revoke all on public.orders from anon, authenticated;
grant all on public.orders to authenticated;

drop policy if exists "orders admin all" on public.orders;
create policy "orders admin all"
  on public.orders for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ── projects (private + anon published-read of 4 columns) ───────────────────────
alter table public.projects enable row level security;

revoke all on public.projects from anon, authenticated;
grant all on public.projects to authenticated;

drop policy if exists "projects admin all" on public.projects;
create policy "projects admin all"
  on public.projects for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- anon may read ONLY the 4 columns the public view needs, and only published rows
-- (policy below). Revoking table-level SELECT first, then re-granting column-level
-- is the CHAR-002-safe pattern (row-level RLS alone cannot hide a column).
grant select (id, slug, status, template_id) on public.projects to anon;

drop policy if exists "projects anon published read" on public.projects;
create policy "projects anon published read"
  on public.projects for select
  to anon
  using (status = 'published');

-- ── published_invitations view (security_invoker=true) ──────────────────────────
-- Exposes ONLY published_config (gated snapshot) + template_key (registry
-- definition_ref) + slugs/ids. NEVER invitation_config / draft_config. UNION ALL
-- keeps legacy events (project_id is null, status='published') resolvable.
create or replace view public.published_invitations
with (security_invoker = true) as
select
  p.slug            as slug,
  e.published_config as published_config,   -- gated snapshot ONLY
  t.definition_ref  as template_key,        -- → registry TemplateId
  p.id              as project_id,
  e.id              as event_id
from public.projects p
join public.events e on e.project_id = p.id
join public.templates t on t.id = p.template_id
where p.status = 'published'
union all
select
  ev.slug, ev.published_config, ev.template, null::uuid, ev.id
from public.events ev
where ev.status = 'published' and ev.project_id is null;  -- legacy invites

grant select on public.published_invitations to anon, authenticated;

-- Rollback (down):
--   drop view if exists public.published_invitations;
--   drop policy if exists "projects anon published read" on public.projects;
--   revoke select (id, slug, status, template_id) on public.projects from anon;
--   drop policy if exists "projects admin all" on public.projects;
--   drop policy if exists "orders admin all" on public.orders;
--   drop policy if exists "customers admin all" on public.customers;
--   revoke all on public.projects, public.orders, public.customers from anon, authenticated;
