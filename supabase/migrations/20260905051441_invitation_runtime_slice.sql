-- Invitation Runtime vertical slice.
-- Runtime authoring and publication are isolated from the legacy
-- draft_config/published_config pair. The public view exposes only the
-- published snapshot and remains security_invoker so events/projects RLS is
-- still authoritative.

alter table public.events
  add column if not exists runtime_draft jsonb,
  add column if not exists published_runtime jsonb;

comment on column public.events.runtime_draft is
  'Private Invitation Runtime authoring document. Never exposed to anon.';
comment on column public.events.published_runtime is
  'Published Invitation Runtime snapshot, including exact implementationKey + version.';

-- Preserve the established column-level CHAR-002 boundary. A new public
-- column is not reachable until granted explicitly; runtime_draft is omitted.
revoke select on public.events from anon;
grant select (
  id, slug, name, template, type, status, published_config, published_runtime,
  published_at, updated_at, created_at, project_id
) on public.events to anon;

create or replace view public.published_invitations
with (security_invoker = true) as
select
  p.slug             as slug,
  e.published_config as published_config,
  t.definition_ref   as template_key,
  p.id               as project_id,
  e.id               as event_id,
  e.published_runtime as published_runtime
from public.projects p
join public.events e on e.project_id = p.id
join public.templates t on t.id = p.template_id
where e.status = 'published'
union all
select
  ev.slug,
  ev.published_config,
  ev.template,
  null::uuid,
  ev.id,
  ev.published_runtime
from public.events ev
where ev.status = 'published' and ev.project_id is null;

grant select on public.published_invitations to anon, authenticated;

-- Rollback:
--   recreate published_invitations with its previous five columns;
--   revoke select on public.events from anon;
--   grant select (id, slug, name, template, type, status, published_config,
--     published_at, updated_at, created_at, project_id) on public.events to anon;
--   alter table public.events drop column if exists published_runtime;
--   alter table public.events drop column if exists runtime_draft;
