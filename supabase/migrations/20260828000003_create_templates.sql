-- Migration: create templates catalog table + definition_ref (registry TemplateId)
-- SDD change: sprint1-sales-machine — WU-1
-- Depends on: 20260828000002 (shared public.set_updated_at)

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  definition_ref text not null,   -- maps to src/templates/registry.ts TemplateId
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- definition_ref is validated app-side (Server Action) against templateRegistry
-- keys in src/templates/registry.ts — it is NOT a foreign key to the registry.
comment on column public.templates.definition_ref is
  'Registry key (TemplateId), e.g. basic-event-v1, editorial-calida-v1, elegante-v1. '
  'Validated in the Server Action against templateRegistry keys (src/templates/registry.ts); NOT a FK.';

create trigger trg_templates_updated_at
  before update on public.templates
  for each row execute function public.set_updated_at();

-- Rollback (down):
--   drop trigger if exists trg_templates_updated_at on public.templates;
--   drop table if exists public.templates;
--   drop function if exists public.set_updated_at();  -- only after 20260828000002
