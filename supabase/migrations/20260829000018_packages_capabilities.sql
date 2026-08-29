-- Migration: packages.capabilities — capability matrix (WU-1)
-- SDD change: event-onboarding — WU-1 (Slice 1)
-- Depends on: 20260828000002 (packages), 20260828000010 (seed)
--
-- package-catalog delta: `packages.capabilities jsonb` holds structured
-- capability IDs (design D4 vocabulary: rsvp/hosts/dress_code/gifts/
-- photos/music/logo — the last three reserved for Slice 4, already gateable).
-- These IDs gate wizard field visibility via `filterFormDefinition` (event-
-- onboarding); `features` remains copy display and NEVER gates.
--
-- Idempotent seed: Básico → ["rsvp"], Premium → ["rsvp","hosts","dress_code",
-- "gifts"]. The UPDATE is guarded by `capabilities = '[]'` (the fresh-column
-- default) so re-applying the migration NEVER clobbers operator changes —
-- "re-apply MUST NOT duplicate or clobber".

alter table public.packages
  add column if not exists capabilities jsonb not null default '[]'::jsonb;

-- Seed only rows that still carry the untouched default (idempotent, no clobber).
update public.packages
  set capabilities = '["rsvp"]'::jsonb
  where slug = 'basico' and capabilities = '[]'::jsonb;

update public.packages
  set capabilities = '["rsvp","hosts","dress_code","gifts"]'::jsonb
  where slug = 'premium' and capabilities = '[]'::jsonb;

-- Rollback (down):
--   update public.packages set capabilities = '[]'::jsonb
--     where slug in ('basico', 'premium') and capabilities <> '[]'::jsonb;
--   alter table public.packages drop column if exists capabilities;