-- Add elegante-v1 to events.template CHECK constraint (pre-rows)
-- SDD change: novi-template-3-demo (issue #40) — template #3 registration-economy demo.
-- Pattern: 00003 copy (drop constraint if exists + add), no RLS/backfill/column ALTER.
-- Pre-rows: the integration suite asserts 0 rows with template='elegante-v1' before
-- this ships, so the rollback below needs zero data cleanup.
alter table public.events drop constraint if exists events_template_check;
alter table public.events
  add constraint events_template_check
  check (template in ('basic-event-v1', 'editorial-calida-v1', 'elegante-v1'));
comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1, editorial-calida-v1, elegante-v1';
-- Rollback (down):
--   alter table public.events drop constraint events_template_check;
--   alter table public.events add constraint events_template_check check (template in ('basic-event-v1','editorial-calida-v1'));