-- Migration: add per-guest treatment (gender salutation) column
-- SDD change: novi-rsvp-lista-invitados — fourth amendment (forward migration
-- on top of 20260825000001..00005; the chain PRs #30-#33 are open/unmerged).
--
-- treatment: `a` (Querida) · `d` (Querido) · `fam` (Querida familia) ·
-- `grupo` (Queridos). NULLABLE: NULL = the frontend infers (name starting
-- FLIA/FAMILIA → familia; else feminine). Existing rows stay NULL.

alter table public.guests
  add column treatment text
  check (treatment in ('a', 'd', 'fam', 'grupo'));

-- Rollback (down):
--   alter table public.guests drop column treatment;