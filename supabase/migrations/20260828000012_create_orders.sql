-- Migration: create orders table (freezes commercial snapshot — Decision #2)
-- SDD change: sprint1-sales-machine — WU-2
-- Depends on: 20260828000011 (customers), 20260828000002 (packages)
-- `total` is the immutable amount the customer paid (snapshot); `currency`
-- defaults to 'COP'. Private table (RLS in 20260828000015).

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  package_id uuid not null references public.packages(id) on delete restrict,
  total numeric not null,                       -- price snapshot at purchase time
  deposit_amount numeric,                       -- nullable until checkout (Sprint 3)
  currency text not null default 'COP',
  status text not null default 'draft'
    check (status in ('draft', 'deposit_paid', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- Rollback (down):
--   drop trigger if exists trg_orders_updated_at on public.orders;
--   drop table if exists public.orders;
