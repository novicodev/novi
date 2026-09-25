-- InvitationConfigV1 lifecycle: one replace-only draft, one explicit approval,
-- and one published identity. The existing public snapshot is intentionally
-- preserved while a newer draft is generated or becomes stale.
alter table public.events
  add column runtime_draft_fingerprint text,
  add column runtime_draft_stale boolean not null default true,
  add column runtime_approved_fingerprint text,
  add column runtime_approved_at timestamptz,
  add column runtime_approved_by uuid,
  add column runtime_approval_policy text,
  add column runtime_published_fingerprint text;

alter table public.events
  add constraint events_runtime_draft_fingerprint_check
    check (runtime_draft_fingerprint is null or runtime_draft_fingerprint ~ '^[a-f0-9]{64}$'),
  add constraint events_runtime_approved_fingerprint_check
    check (runtime_approved_fingerprint is null or runtime_approved_fingerprint ~ '^[a-f0-9]{64}$'),
  add constraint events_runtime_published_fingerprint_check
    check (runtime_published_fingerprint is null or runtime_published_fingerprint ~ '^[a-f0-9]{64}$'),
  add constraint events_runtime_approval_complete_check
    check (
      (
        runtime_approved_fingerprint is null
        and runtime_approved_at is null
        and runtime_approved_by is null
        and runtime_approval_policy is null
      )
      or (
        runtime_approved_fingerprint is not null
        and runtime_approved_at is not null
        and runtime_approved_by is not null
        and runtime_approval_policy = 'manual'
      )
    );

comment on column public.events.runtime_draft_fingerprint is
  'SHA-256 identity of the exact private InvitationConfigV1 draft.';
comment on column public.events.runtime_draft_stale is
  'True when a canonical source changed after draft generation.';
comment on column public.events.runtime_approved_fingerprint is
  'Exact draft fingerprint explicitly approved by an authenticated admin.';
comment on column public.events.runtime_approval_policy is
  'Closed approval policy; only manual approval is implemented.';
comment on column public.events.runtime_published_fingerprint is
  'Approved draft fingerprint promoted into the current public snapshot.';

-- A facts mutation invalidates the approval in the same row update. The
-- previous public snapshot and its fingerprint remain intact.
create or replace function public.invalidate_event_runtime_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(new.name, new.slug, new.type, new.form_answers)
    is distinct from row(old.name, old.slug, old.type, old.form_answers)
  then
    new.runtime_draft_stale := true;
    new.runtime_approved_fingerprint := null;
    new.runtime_approved_at := null;
    new.runtime_approved_by := null;
    new.runtime_approval_policy := null;
  end if;
  return new;
end;
$$;

revoke all on function public.invalidate_event_runtime_draft() from public, anon, authenticated;

create trigger trg_events_invalidate_runtime_draft
  before update of name, slug, type, form_answers on public.events
  for each row execute function public.invalidate_event_runtime_draft();

create or replace function public.invalidate_project_brief_runtime_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old_project_id uuid;
  v_new_project_id uuid;
begin
  if tg_op <> 'INSERT' then v_old_project_id := old.project_id; end if;
  if tg_op <> 'DELETE' then v_new_project_id := new.project_id; end if;
  update public.events
  set runtime_draft_stale = true,
      runtime_approved_fingerprint = null,
      runtime_approved_at = null,
      runtime_approved_by = null,
      runtime_approval_policy = null
  where project_id = v_old_project_id or project_id = v_new_project_id;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.invalidate_project_brief_runtime_draft() from public, anon, authenticated;

create trigger trg_project_briefs_invalidate_runtime_draft
  after insert or update or delete on public.project_briefs
  for each row execute function public.invalidate_project_brief_runtime_draft();

create or replace function public.invalidate_project_asset_runtime_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_old_project_id uuid;
  v_new_project_id uuid;
  v_old_relevant boolean := false;
  v_new_relevant boolean := false;
begin
  if tg_op <> 'INSERT' then
    v_old_project_id := old.project_id;
    v_old_relevant := old.purpose = 'invitation'
      and old.usage_consent_at is not null
      and old.asset_intent in ('hero', 'gallery');
  end if;
  if tg_op <> 'DELETE' then
    v_new_project_id := new.project_id;
    v_new_relevant := new.purpose = 'invitation'
      and new.usage_consent_at is not null
      and new.asset_intent in ('hero', 'gallery');
  end if;
  if v_old_relevant or v_new_relevant then
    update public.events
    set runtime_draft_stale = true,
        runtime_approved_fingerprint = null,
        runtime_approved_at = null,
        runtime_approved_by = null,
        runtime_approval_policy = null
    where project_id = v_old_project_id or project_id = v_new_project_id;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.invalidate_project_asset_runtime_draft() from public, anon, authenticated;

create trigger trg_project_assets_invalidate_runtime_draft
  after insert or update or delete on public.project_assets
  for each row execute function public.invalidate_project_asset_runtime_draft();

create or replace function public.invalidate_project_runtime_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(new.slug, new.package_id) is distinct from row(old.slug, old.package_id) then
    update public.events
    set runtime_draft_stale = true,
        runtime_approved_fingerprint = null,
        runtime_approved_at = null,
        runtime_approved_by = null,
        runtime_approval_policy = null
    where project_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.invalidate_project_runtime_draft() from public, anon, authenticated;

create trigger trg_projects_invalidate_runtime_draft
  after update of slug, package_id on public.projects
  for each row execute function public.invalidate_project_runtime_draft();

create or replace function public.invalidate_package_runtime_drafts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.capabilities is distinct from old.capabilities then
    update public.events as event
    set runtime_draft_stale = true,
        runtime_approved_fingerprint = null,
        runtime_approved_at = null,
        runtime_approved_by = null,
        runtime_approval_policy = null
    from public.projects as project
    where project.package_id = new.id
      and event.project_id = project.id;
  end if;
  return new;
end;
$$;

revoke all on function public.invalidate_package_runtime_drafts() from public, anon, authenticated;

create trigger trg_packages_invalidate_runtime_drafts
  after update of capabilities on public.packages
  for each row execute function public.invalidate_package_runtime_drafts();

-- Rollback (down):
--   drop trigger if exists trg_packages_invalidate_runtime_drafts on public.packages;
--   drop trigger if exists trg_projects_invalidate_runtime_draft on public.projects;
--   drop trigger if exists trg_project_assets_invalidate_runtime_draft on public.project_assets;
--   drop trigger if exists trg_project_briefs_invalidate_runtime_draft on public.project_briefs;
--   drop trigger if exists trg_events_invalidate_runtime_draft on public.events;
--   drop function if exists public.invalidate_package_runtime_drafts();
--   drop function if exists public.invalidate_project_runtime_draft();
--   drop function if exists public.invalidate_project_asset_runtime_draft();
--   drop function if exists public.invalidate_project_brief_runtime_draft();
--   drop function if exists public.invalidate_event_runtime_draft();
--   alter table public.events
--     drop constraint if exists events_runtime_approval_complete_check,
--     drop constraint if exists events_runtime_published_fingerprint_check,
--     drop constraint if exists events_runtime_approved_fingerprint_check,
--     drop constraint if exists events_runtime_draft_fingerprint_check,
--     drop column if exists runtime_published_fingerprint,
--     drop column if exists runtime_approval_policy,
--     drop column if exists runtime_approved_by,
--     drop column if exists runtime_approved_at,
--     drop column if exists runtime_approved_fingerprint,
--     drop column if exists runtime_draft_stale,
--     drop column if exists runtime_draft_fingerprint;
