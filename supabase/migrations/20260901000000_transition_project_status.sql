-- Migration: RPC transition_project_status (atomic status transition, audit WARNING-1)
-- SDD change: novi-project-brief-collaboration — Phase 2 / Slice 2 recovery (PR2)
-- Depends on: 20260831000001 (project_brief_collaboration: projects, project_activity)
-- Creates: RPC public.transition_project_status (SECURITY INVOKER, search_path public)

-- ── RPC transition_project_status (atomic status change, audit WARNING-1) ──
-- Replaces the two-statement status-update + activity-insert in the Server
-- Action with a SINGLE transaction: the guarded status UPDATE and the
-- actor-attributed project_activity INSERT either both commit or both roll
-- back (no status change without an audit entry). Follows the
-- create_project_with_brief pattern: SECURITY INVOKER + `set search_path`,
-- an explicit actor param (never caller-supplied on the success path — the
-- Server Action passes the gated admin), and fail-closed behavior (raising
-- when a required pre-condition fails, so a bogus transition can never be
-- logged or applied).
--
-- Contract:
--   - p_expected_status guards concurrency: UPDATE ... WHERE status =
--     p_expected_status; 0 rows ⇒ raise CONFLICT (the caller surfaces
--     "reload and retry"). No lost transitions.
--   - p_target_status AND p_expected_status must be declared lifecycle
--     statuses, and the move forward-adjacent only; `published`, backward
--     moves and skipped states raise (the Server Action already validates
--     via lifecycle.transitionError, but the RPC is the authority for direct
--     callers — fail closed).
--   - p_actor_user_id is the admin who performed the transition. When it is
--     null we fall back to auth.uid(); if still null we raise (service_role
--     has no JWT) so the audit actor is never anonymous.
--   - SECURITY INVOKER: no privilege escalation; the admin-only RLS on
--     projects/project_activity still denies a non-admin caller.
create or replace function public.transition_project_status(
  p_project_id uuid,
  p_target_status text,
  p_expected_status text,
  p_actor_user_id uuid default null
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_actor_user_id uuid;
begin
  -- 1. The transition must be to a declared lifecycle status (never 'published').
  if p_target_status not in ('draft', 'ready', 'in_progress', 'review', 'approved') then
    raise exception 'Invalid project status: %', p_target_status;
  end if;

  -- 2. The expected source status must be a declared lifecycle status and the
  --    move forward-adjacent only (mirror of lifecycle.PROJECT_TRANSITIONS) —
  --    fail closed for direct callers; no backward moves, no skipped states.
  if p_expected_status not in ('draft', 'ready', 'in_progress', 'review', 'approved') then
    raise exception 'Invalid current project status: %', p_expected_status;
  end if;
  if not (
    (p_expected_status = 'draft' and p_target_status = 'ready') or
    (p_expected_status = 'ready' and p_target_status = 'in_progress') or
    (p_expected_status = 'in_progress' and p_target_status = 'review') or
    (p_expected_status = 'review' and p_target_status = 'approved')
  ) then
    raise exception 'Cannot transition from "%" to "%"', p_expected_status, p_target_status;
  end if;

  -- 3. Resolve the actor: the explicit gated admin wins; auth.uid() is the
  --    fallback; never anonymous.
  v_actor_user_id := coalesce(p_actor_user_id, auth.uid());
  if v_actor_user_id is null then
    raise exception 'p_actor_user_id is required when no authenticated session';
  end if;

  -- 4. Atomic guarded status update — 0 rows means a concurrent change.
  update projects
     set status = p_target_status
   where id = p_project_id
     and status = p_expected_status;

  if not found then
    raise exception 'Project status changed concurrently; reload and retry' using errcode = 'P0001';
  end if;

  -- 5. Actor-attributed audit entry (append-only, same transaction).
  insert into project_activity (project_id, actor_user_id, event_type, metadata)
  values (p_project_id, v_actor_user_id, 'project_status_changed',
          jsonb_build_object('from', p_expected_status, 'to', p_target_status));

  -- 6. Summary.
  return jsonb_build_object(
    'project_id', p_project_id,
    'status', p_target_status
  );
end;
$$;

-- Execute granted ONLY to service_role (Server Action) + authenticated
-- (direct admin ops; admin-only RLS still denies non-admin callers).
revoke execute on function public.transition_project_status(uuid, text, text, uuid) from anon, public;
grant execute on function public.transition_project_status(uuid, text, text, uuid) to service_role, authenticated;

-- Rollback (down):
--   revoke execute on function public.transition_project_status(uuid, text, text, uuid) from service_role, authenticated;
--   drop function if exists public.transition_project_status(uuid, text, text, uuid);
