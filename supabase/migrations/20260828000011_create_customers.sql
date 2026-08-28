-- Migration: create customers commercial-identity table
-- SDD change: sprint1-sales-machine — WU-2 (commercial tables, private-first)
-- Depends on: 20260828000002 (shared public.set_updated_at trigger fn)
-- Private table: anon gets NO access; only admins (app_metadata.role='admin') may
-- act, via RLS in 20260828000015_private_rls_view.sql.

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or email ~* '^.+@.+\..+$'),
  phone text check (phone is null or char_length(phone) between 3 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- Rollback (down):
--   drop trigger if exists trg_customers_updated_at on public.customers;
--   drop table if exists public.customers;
