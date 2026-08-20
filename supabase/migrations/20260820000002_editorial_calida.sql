-- Migration: add editorial-calida-v1 to events.template CHECK
-- SDD change: novi-template-editorial-calida — PR1 Foundation (1.6)

-- Drop previous CHECK that only allowed basic-event-v1 (auto-named constraint).
-- Use dynamic lookup to avoid hard-coding generated name.
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.events'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%template%in%''basic-event-v1''%'
  loop
    execute format('alter table public.events drop constraint %I', r.conname);
  end loop;
end;
$$;

-- Recreate with both registry keys (idempotent via IF NOT EXISTS emulation)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.events'::regclass
      and conname = 'events_template_check'
  ) then
    alter table public.events
      add constraint events_template_check
      check (template in ('basic-event-v1', 'editorial-calida-v1'));
  end if;
end;
$$;

comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1, editorial-calida-v1';

-- Rollback (if 0 rows with editorial-calida-v1):
-- alter table public.events drop constraint events_template_check;
-- alter table public.events add constraint events_template_check check (template in ('basic-event-v1'));
