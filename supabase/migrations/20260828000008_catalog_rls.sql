-- Migration: RLS grants for catalog tables (packages, templates, package_templates)
-- SDD change: sprint1-sales-machine — WU-1 (catalog schema & seed)
-- Depends on: 20260828000002, 20260828000003, 20260828000004
-- Pattern: design.md §4 "Catalog tables". anon may SELECT (selection UI);
-- authenticated admins (app_metadata.role='admin') may write. No private-first
-- RLS here — that belongs to customers/orders/projects (WU-2).

-- ── packages ──────────────────────────────────────────────────────────────────
alter table public.packages enable row level security;

revoke all on public.packages from anon, authenticated;
grant select on public.packages to anon, authenticated;
grant insert, update, delete on public.packages to authenticated;

drop policy if exists "packages public read" on public.packages;
create policy "packages public read"
  on public.packages for select
  to anon, authenticated
  using (true);

drop policy if exists "packages admin write" on public.packages;
create policy "packages admin write"
  on public.packages for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ── templates ─────────────────────────────────────────────────────────────────
alter table public.templates enable row level security;

revoke all on public.templates from anon, authenticated;
grant select on public.templates to anon, authenticated;
grant insert, update, delete on public.templates to authenticated;

drop policy if exists "templates public read" on public.templates;
create policy "templates public read"
  on public.templates for select
  to anon, authenticated
  using (true);

drop policy if exists "templates admin write" on public.templates;
create policy "templates admin write"
  on public.templates for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ── package_templates (junction, anon SELECT for availability lookup) ──────────
alter table public.package_templates enable row level security;

revoke all on public.package_templates from anon, authenticated;
grant select on public.package_templates to anon, authenticated;
grant insert, update, delete on public.package_templates to authenticated;

drop policy if exists "package_templates public read" on public.package_templates;
create policy "package_templates public read"
  on public.package_templates for select
  to anon, authenticated
  using (true);

drop policy if exists "package_templates admin write" on public.package_templates;
create policy "package_templates admin write"
  on public.package_templates for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Rollback (down):
--   drop policy if exists "packages public read" on public.packages;
--   drop policy if exists "packages admin write" on public.packages;
--   drop policy if exists "templates public read" on public.templates;
--   drop policy if exists "templates admin write" on public.templates;
--   drop policy if exists "package_templates public read" on public.package_templates;
--   drop policy if exists "package_templates admin write" on public.package_templates;
--   revoke all on public.packages, public.templates, public.package_templates from anon, authenticated;
