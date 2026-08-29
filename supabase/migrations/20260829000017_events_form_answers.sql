-- Migration: events.form_answers — canonical onboarding answers blob (WU-1)
-- SDD change: event-onboarding — WU-1 (Slice 1)
-- Depends on: 20260828000014 (events project columns), 20260824000006 (CHAR-002)
--
-- ADR-0008 invariant 1: `events.form_answers` is the CANONICAL representation
-- of what the client responded — NOT a cache of `invitation_config`. It is the
-- fourth events blob (draft_config legacy editor / invitation_config derived
-- projection / published_config gated snapshot / form_answers canonical raw
-- answers). Pre-onboarding rows read `'{}'` (no data migration — backward
-- compat via the NOT NULL DEFAULT).
--
-- CHAR-002 no-fuga (pattern 20260824000006): RLS is ROW-level only, and
-- auto_expose_new_tables would grant anon table-level SELECT on the new column.
-- The safe boundary is revoke table-level + re-grant of the published surface
-- column by column — form_answers is NEVER granted to anon. The
-- `published_invitations` view (security_invoker = true) selects a fixed
-- column list and therefore never projects it.

alter table public.events
  add column if not exists form_answers jsonb not null default '{}'::jsonb;

-- CHAR-002-safe re-grant: anon keeps exactly the published/join surface.
-- (00006 granted id..created_at; 00014 added project_id — both preserved here.)
revoke select on public.events from anon;
grant select (id, slug, name, template, type, status, published_config,
  published_at, updated_at, created_at, project_id) on public.events to anon;

-- Rollback (down):
--   revoke select (id, slug, name, template, type, status, published_config,
--     published_at, updated_at, created_at, project_id) on public.events from anon;
--   grant select on public.events to anon;   -- restores the pre-00006 table-level grant
--   alter table public.events drop column if exists form_answers;