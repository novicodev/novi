-- Migration: evolve events with project_id FK + celebration columns + invitation_config
-- SDD change: sprint1-sales-machine — WU-2
-- Depends on: 20260828000013 (projects)
-- Idempotent (add column if not exists). Existing columns (slug, name, type,
-- template, status, draft_config, published_config, ...) are PRESERVED.
--   - `type` already exists on events → the add is a no-op (kept for parity).
--   - `celebrant/date/time/location` are the new queryable structured columns.
--   - `invitation_config` is the editable declarative blob (supersedes the admin
--     editor's draft_config); published_config remains the gated public snapshot.
-- CHAR-002: only `project_id` (a non-sensitive FK) is exposed to anon so the
-- `published_invitations` view can join events → projects. invitation_config is
-- deliberately NOT granted to anon.

alter table public.events
  add column if not exists project_id uuid references public.projects(id) on delete cascade,
  add column if not exists type text,
  add column if not exists celebrant text,
  add column if not exists date date,
  add column if not exists time time,
  add column if not exists location text,
  add column if not exists invitation_config jsonb not null default '{}'::jsonb;

create index if not exists idx_events_project_id on public.events (project_id);

-- CHAR-002-safe: expose ONLY the non-sensitive project_id FK to anon.
grant select (project_id) on public.events to anon;

-- Rollback (down):
--   revoke select (project_id) on public.events from anon;
--   drop index if exists idx_events_project_id;
--   alter table public.events
--     drop column if exists project_id,
--     drop column if exists celebrant,
--     drop column if exists date,
--     drop column if exists time,
--     drop column if exists location,
--     drop column if exists invitation_config;
--   (do NOT drop `type` — it pre-existed this migration)
