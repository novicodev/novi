-- Migration: create guests table + RLS (anon fully revoked + CHAR-002 SELECT guard)
-- SDD change: novi-rsvp-lista-invitados — Slice A (PR1)

-- ── Table: guests ──────────────────────────────────────────────────────────
-- RSVP trackable without a form (MVP Flujo B). The host records each guest's
-- status manually; a per-guest url-safe token identifies the guest server-side
-- via the read-only anon RPC get_guest_rsvp (migration 20260825000002).
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  token text not null unique
    check (token ~ '^[A-Za-z0-9_-]{24,64}$'),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) between 3 and 160),
  phone text check (phone is null or char_length(phone) between 3 and 160),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index: lookups by event (admin list). Token lookups (RPC identity resolve)
-- use the UNIQUE constraint's implicit index — no explicit idx_guests_token.
create index if not exists idx_guests_event_id on public.guests (event_id);

-- Trigger: auto-update updated_at on row update (same shape as service_requests).
create or replace function public.handle_guests_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_guests_updated_at on public.guests;
create trigger trg_guests_updated_at
  before update on public.guests
  for each row execute function public.handle_guests_updated_at();

-- ── RLS ────────────────────────────────────────────────────────────────────
alter table public.guests enable row level security;

-- anon has NO table privileges. The explicit `revoke select ... from anon` is
-- the CHAR-002 guard against auto_expose_new_tables=true re-exposing the table
-- to anon (same lesson as 20260824000006: an RLS policy is row-level only and
-- does NOT stop a table-level SELECT grant).
revoke all on public.guests from anon, authenticated;
revoke select on public.guests from anon;

-- The admin policy below is the ONLY boundary over guest PII (name/email/phone)
-- for the `authenticated` role: these grants exist solely so the policy can take
-- effect (PostgreSQL requires the base privilege for a policy to function).
-- WARNING — do NOT add a permissive policy (e.g. `for all using (true)`): with
-- these grants in place it would instantly expose every guest's PII to ANY
-- authenticated user. This repo burned that exact trap on `events` and locked
-- it down in 20260823000002. A non-admin authenticated session is filtered to
-- 0 rows by the policy's USING clause.
grant select, insert, update, delete on public.guests to authenticated;

drop policy if exists "guests authenticated admin all" on public.guests;
create policy "guests authenticated admin all" on public.guests
  for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Rollback (down):
--   drop trigger if exists trg_guests_updated_at on public.guests;
--   drop function if exists public.handle_guests_updated_at();
--   drop policy if exists "guests authenticated admin all" on public.guests;
--   drop table if exists public.guests;