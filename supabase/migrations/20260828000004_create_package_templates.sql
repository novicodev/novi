-- Migration: create package_templates M:N junction
-- SDD change: sprint1-sales-machine — WU-1
-- Depends on: 20260828000002 (packages), 20260828000003 (templates)

create table if not exists public.package_templates (
  package_id uuid not null references public.packages(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  primary key (package_id, template_id)
);

-- Rollback (down):
--   drop table if exists public.package_templates;
