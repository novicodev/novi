-- Migration: create projects table (UNIQUE slug = source of truth)
-- SDD change: sprint1-sales-machine — WU-2
-- Depends on: 20260828000012 (orders), 20260828000002 (packages),
--             20260828000003 (templates)
-- Keeps package_id + template_id denormalization (Decision #3): they record the
-- project's production decisions, independent of the order. Private table (RLS in
-- 20260828000015); `slug` carries a UNIQUE index (not a table constraint) so the
-- RPC can catch unique_violation (23505) and retry with a `-N` suffix.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  package_id uuid not null references public.packages(id) on delete restrict,
  template_id uuid not null references public.templates(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'ready', 'in_progress', 'review', 'approved', 'published')),
  slug text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_projects_slug_unique on public.projects (slug);
create index if not exists idx_projects_customer_id on public.projects (customer_id);
create index if not exists idx_projects_order_id on public.projects (order_id);

create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- Rollback (down):
--   drop trigger if exists trg_projects_updated_at on public.projects;
--   drop index if exists idx_projects_slug_unique;
--   drop index if exists idx_projects_customer_id;
--   drop index if exists idx_projects_order_id;
--   drop table if exists public.projects;
