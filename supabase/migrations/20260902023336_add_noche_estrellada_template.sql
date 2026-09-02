-- Migration already applied remotely on 2026-09-02.
-- Reconstructed from supabase_migrations.schema_migrations so local and remote
-- migration history remain aligned before deploying later schema changes.

alter table public.events drop constraint if exists events_template_check;

alter table public.events
  add constraint events_template_check
  check (template in (
    'basic-event-v1',
    'editorial-calida-v1',
    'elegante-v1',
    'noche-estrellada-v1'
  ));

comment on column public.events.template is
  'Registry key validated by events_template_check; values correspond to template definition_ref keys.';
