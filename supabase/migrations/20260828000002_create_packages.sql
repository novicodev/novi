-- Migration: create packages catalog table + shared set_updated_at trigger fn
-- SDD change: sprint1-sales-machine — WU-1 (catalog schema & seed)
-- Depends on: none

-- Shared updated_at trigger function (idiomatic, CHAR-002-clean). Created first so
-- later catalog tables (templates) can attach the same trigger. `create or replace`
-- keeps it idempotent across re-applies.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text,
  features jsonb not null default '[]'::jsonb,
  price numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_packages_updated_at
  before update on public.packages
  for each row execute function public.set_updated_at();

-- Rollback (down):
--   drop trigger if exists trg_packages_updated_at on public.packages;
--   drop table if exists public.packages;
--   (public.set_updated_at is shared with templates — drop only after 20260828000003)
