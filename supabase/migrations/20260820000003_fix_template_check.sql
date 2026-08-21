-- Fix template CHECK that previous migration missed (pattern was = not IN)
alter table public.events drop constraint if exists events_template_check;
alter table public.events
  add constraint events_template_check
  check (template in ('basic-event-v1', 'editorial-calida-v1'));
comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1, editorial-calida-v1';
