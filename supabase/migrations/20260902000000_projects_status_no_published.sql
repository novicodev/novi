-- Migration: correct projects.status CHECK — 'published' is no longer a project state
-- SDD change: novi-project-brief-collaboration — Phase 4 / task 4.1 (PR4)
-- Depends on: 20260828000013 (create_projects: projects_status_check)
-- Fixes the tracked design/verify WARNING (open since Slice 1): the CHECK on
-- projects.status still allowed 'published', conflating production approval
-- with public release. Publication is event-owned (ADR-0009); the corrected
-- constraint admits ONLY the five lifecycle states.

-- ── Constraint correction (NOT VALID) ──────────────────────────────────────
-- The new CHECK is added NOT VALID: PostgreSQL does not scan existing rows, so
-- pre-correction legacy rows that still carry status='published' are PRESERVED
-- (the migration performs NO data DML — no backfill, no status rewrite, per
-- project-workspace spec "Non-goals and Migration"). Those rows keep resolving
-- through the anonymous `published_invitations` view (its project branch still
-- filters status='published', untouched here) and keep rendering as-is in the
-- workspace indicators (indicators.ts treats legacy published as valid=false,
-- never mapped to approved).
--
-- FAIL-CLOSED semantics for legacy rows: because the NOT VALID constraint is
-- still enforced on INSERT and on every UPDATE (only the initial scan is
-- skipped), any write to a legacy published row is rejected. That is
-- intentional: published projects are terminal/legacy data and must never be
-- silently moved into the new lifecycle (which is forward-adjacent only and
-- rejects published as both source and target — lifecycle.ts +
-- transition_project_status RPC). Admin reads and public resolution are
-- unaffected.
alter table public.projects drop constraint projects_status_check;

alter table public.projects
  add constraint projects_status_check
  check (status in ('draft', 'ready', 'in_progress', 'review', 'approved'))
  not valid;

-- Rollback (down): restore the legacy CHECK that also admits 'published'.
--   alter table public.projects drop constraint projects_status_check;
--   alter table public.projects
--     add constraint projects_status_check
--     check (status in ('draft', 'ready', 'in_progress', 'review', 'approved', 'published'));
--   -- Optionally re-validate once a backfill decision is made:
--   -- alter table public.projects validate constraint projects_status_check;