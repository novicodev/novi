-- Migration: add cupos (seats) column to guests
-- SDD change: novi-rsvp-lista-invitados — second amendment (forward migration
-- on top of 20260825000001..00004; the chain PRs #30-#33 are open/unmerged).
--
-- Why: the organizer needs seats per guest (external Astro admin + novi admin
-- mint). Existing rows get cupos=1 (NOT NULL DEFAULT 1); the CHECK keeps the
-- bound consistent with the zod schema (min 1 max 999).

alter table public.guests
  add column cupos integer not null default 1
  check (cupos between 1 and 999);

-- Rollback (down):
--   alter table public.guests drop column cupos;