-- Migration: project payments persistence and security boundaries
-- Issue: #104. Depends on 20260908000000 (agreed project total).
--
-- Verification (local): inspect pg_constraint, pg_indexes, information_schema
-- role_table_grants and pg_policies for public.project_payments.

-- `purpose` was introduced as nullable for legacy assets. Keep legacy NULLs
-- intact while adding the receipt classification for new payment records.
alter table public.project_assets
  drop constraint if exists project_assets_purpose_check;
alter table public.project_assets
  add constraint project_assets_purpose_check
  check (purpose is null or purpose in ('invitation', 'reference', 'payment_receipt'));

-- A composite key lets the payment FK prove identity, ownership and receipt use.
alter table public.project_assets
  add constraint project_assets_id_project_id_purpose_unique unique (id, project_id, purpose);

create table public.project_payments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  amount numeric(14, 0) not null check (amount > 0),
  payment_type text not null check (payment_type in ('deposit', 'balance', 'full', 'addon', 'other')),
  method text not null check (method in ('nequi', 'daviplata', 'bancolombia', 'cash', 'other')),
  status text not null check (status in ('pending', 'confirmed', 'rejected', 'refunded')),
  paid_at timestamptz,
  reference text,
  notes text,
  receipt_asset_id uuid,
  receipt_purpose text not null default 'payment_receipt'
    check (receipt_purpose = 'payment_receipt'),
  source text not null check (source in ('manual', 'gateway')),
  provider text,
  external_id text,
  created_by_user_id uuid references auth.users(id) on delete set null,
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_payments_receipt_same_project_fkey
    foreign key (receipt_asset_id, project_id, receipt_purpose)
    references public.project_assets(id, project_id, purpose) on delete restrict,
  constraint project_payments_manual_contract_check check (
    source <> 'manual' or (
      status = 'confirmed' and receipt_asset_id is not null and paid_at is not null
      and created_by_user_id is not null and provider is null and external_id is null
    )
  ),
  constraint project_payments_gateway_contract_check check (
    source <> 'gateway' or (provider is not null and external_id is not null)
  ),
  constraint project_payments_paid_at_status_check check (
    status not in ('confirmed', 'refunded') or paid_at is not null
  )
);

create index project_payments_project_paid_at_idx
  on public.project_payments (project_id, paid_at desc, created_at desc);
create unique index project_payments_receipt_asset_unique
  on public.project_payments (receipt_asset_id) where receipt_asset_id is not null;
create unique index project_payments_gateway_external_unique
  on public.project_payments (provider, external_id)
  where source = 'gateway';

create trigger trg_project_payments_updated_at
  before update on public.project_payments
  for each row execute function public.set_updated_at();

alter table public.project_payments enable row level security;
revoke all on public.project_payments from anon, authenticated;
grant select, insert, update on public.project_payments to authenticated;

create policy "project_payments admin select"
  on public.project_payments for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "project_payments admin insert"
  on public.project_payments for insert to authenticated
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');
create policy "project_payments admin update"
  on public.project_payments for update to authenticated
  using ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  with check ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

comment on table public.project_payments is
  'Payment history per project. orders.deposit_amount and orders.status remain legacy and are not a payment ledger.';

-- Rollback (down):
--   drop policy if exists "project_payments admin update" on public.project_payments;
--   drop policy if exists "project_payments admin insert" on public.project_payments;
--   drop policy if exists "project_payments admin select" on public.project_payments;
--   drop table if exists public.project_payments;
--   alter table public.project_assets drop constraint if exists project_assets_id_project_id_purpose_unique;
