-- Migration: idempotent seed for catalog (packages, templates, package_templates)
-- SDD change: sprint1-sales-machine — WU-1
-- Depends on: 20260828000008 (catalog RLS)
-- Idempotent: packages/templates upsert by UNIQUE slug; junction no-ops on conflict.
-- definition_ref values validated at authoring against src/templates/registry.ts
-- TemplateId keys: basic-event-v1, editorial-calida-v1, elegante-v1.

-- Packages
insert into public.packages (name, slug, description, features, price)
values
  (
    'Básico',
    'basico',
    'Paquete de entrada para eventos sencillos.',
    '["Hasta 50 invitados", "1 plantilla incluida", "RSVP básica", "Mensaje de confirmación"]'::jsonb,
    149000
  ),
  (
    'Premium',
    'premium',
    'Paquete completo con todas las plantillas y seguimiento avanzado.',
    '["Invitados ilimitados", "Todas las plantillas", "RSVP + cupos", "Seguimiento de confirmaciones", "Soporte prioritario"]'::jsonb,
    399000
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  features = excluded.features,
  price = excluded.price;

-- Templates (definition_ref = registry TemplateId)
insert into public.templates (name, slug, description, definition_ref)
values
  ('Basic Event', 'basic-event', 'Plantilla básica de evento.', 'basic-event-v1'),
  ('Editorial Cálida', 'editorial-calida', 'Plantilla editorial cálida.', 'editorial-calida-v1')
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  definition_ref = excluded.definition_ref;

-- package_templates availability mapping:
--   Básico        → basic-event
--   Premium       → basic-event + editorial-calida
with bas as (select id from public.packages where slug = 'basico'),
     prem as (select id from public.packages where slug = 'premium'),
     te_basic as (select id from public.templates where slug = 'basic-event'),
     te_edit as (select id from public.templates where slug = 'editorial-calida')
insert into public.package_templates (package_id, template_id)
select bas.id, te_basic.id from bas, te_basic
union all
select prem.id, te_basic.id from prem, te_basic
union all
select prem.id, te_edit.id from prem, te_edit
on conflict (package_id, template_id) do nothing;

-- Rollback (down):
--   delete from public.package_templates;
--   delete from public.templates;
--   delete from public.packages;
