-- Migration: RPC mutate_project_task (atomic task write + activity insert, audit WARNING-2)
-- SDD change: novi-project-brief-collaboration — Phase 4 / task 4.1 (PR4)
-- Depends on: 20260831000001 (project_brief_collaboration: project_tasks, project_activity)
-- Creates: RPC public.mutate_project_task (SECURITY INVOKER, search_path public)

-- ── RPC mutate_project_task (atomic task mutation, verify WARNING-2) ───────
-- Replaces the two-statement task write + activity insert in the Server
-- Action with a SINGLE transaction: the task mutation and the
-- actor-attributed project_activity INSERT either both commit or both roll
-- back (a task can never change without an audit entry, and a failed audit
-- write rolls the task change back). Follows the transition_project_status
-- pattern (20260901000000): SECURITY INVOKER + `set search_path`, an explicit
-- actor param (never caller-supplied on the success path — the Server Action
-- passes the gated admin), and fail-closed behavior.
--
-- Contract:
--   - p_operation ∈ {'create','update','delete'}; p_fields is a validated
--     jsonb object whose keys are whitelisted per operation.
--   - create: title required (≤ 200), description nullable (≤ 2000),
--     assignee_user_id nullable; status always starts 'pending'.
--   - update: patch keys ⊆ {title, description, status, assignee_user_id}
--     with bounded values and status ∈ the task status enum; the current row
--     is locked (FOR UPDATE) so the assignee_from/to metadata is race-free;
--     0 affected rows after the guarded UPDATE ⇒ raise NOT FOUND (a
--     concurrently-deleted task fails closed instead of returning success).
--   - delete: guarded DELETE; 0 rows ⇒ raise NOT FOUND.
--   - p_actor_user_id is the admin who performed the change; null falls back
--     to auth.uid(), and if still null the RPC raises (service_role has no
--     JWT) so the audit actor is never anonymous.
--   - SECURITY INVOKER: no privilege escalation; the admin-only RLS on
--     project_tasks/project_activity still denies a non-admin caller.
create or replace function public.mutate_project_task(
  p_project_id uuid,
  p_operation text,
  p_task_id uuid default null,
  p_fields jsonb default '{}'::jsonb,
  p_actor_user_id uuid default null
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_actor_user_id uuid;
  v_task_id uuid;
  v_prev_assignee uuid;
  v_metadata jsonb;
  v_patch jsonb := '{}'::jsonb;
  v_key text;
  v_value jsonb;
begin
  -- 1. Operation must be one of the declared modes.
  if p_operation not in ('create', 'update', 'delete') then
    raise exception 'Invalid task operation: %', p_operation;
  end if;

  -- 2. p_fields must be a jsonb object (never an array/scalar).
  if jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'p_fields must be a jsonb object';
  end if;

  -- 3. Resolve the actor: the explicit gated admin wins; auth.uid() is the
  --    fallback; never anonymous.
  v_actor_user_id := coalesce(p_actor_user_id, auth.uid());
  if v_actor_user_id is null then
    raise exception 'p_actor_user_id is required when no authenticated session';
  end if;

  if p_operation = 'create' then
    -- 4a. create: title required + bounded; description bounded; assignee optional.
    if p_fields ? 'title' is false then
      raise exception 'title is required';
    end if;
    if length(btrim(p_fields ->> 'title')) = 0 then
      raise exception 'title is required';
    end if;
    if length(p_fields ->> 'title') > 200 then
      raise exception 'title is too long';
    end if;
    if p_fields ? 'description' and p_fields ->> 'description' is not null
       and length(p_fields ->> 'description') > 2000 then
      raise exception 'description is too long';
    end if;

    insert into project_tasks (project_id, title, description, status, assignee_user_id)
    values (
      p_project_id,
      p_fields ->> 'title',
      nullif(p_fields ->> 'description', ''),
      'pending',
      (p_fields ->> 'assignee_user_id')::uuid
    )
    returning id into v_task_id;

    v_metadata := jsonb_build_object('task_id', v_task_id, 'title', p_fields ->> 'title');

  elsif p_operation = 'update' then
    -- 4b. update: whitelist the patch keys + bound values; lock the row so the
    --     assignee_from metadata is race-free; guarded UPDATE fails closed.
    for v_key, v_value in select * from jsonb_each(p_fields) loop
      if v_key not in ('title', 'description', 'status', 'assignee_user_id') then
        raise exception 'Invalid task field: %', v_key;
      end if;
      if v_key = 'title' then
        if length(v_value #>> '{}') = 0 then
          raise exception 'title is required';
        end if;
        if length(v_value #>> '{}') > 200 then
          raise exception 'title is too long';
        end if;
      end if;
      if v_key = 'description' and v_value is not null
         and length(v_value #>> '{}') > 2000 then
        raise exception 'description is too long';
      end if;
      if v_key = 'status' and v_value #>> '{}' not in ('pending', 'in_progress', 'done', 'cancelled') then
        raise exception 'Invalid task status: %', v_value #>> '{}';
      end if;
      v_patch := jsonb_set(v_patch, array[v_key], v_value);
    end loop;

    if v_patch = '{}'::jsonb then
      raise exception 'nothing to update';
    end if;

    -- Lock the current row to read the previous assignee (race-free from/to).
    select assignee_user_id into v_prev_assignee
      from project_tasks
     where id = p_task_id and project_id = p_project_id
     for update;

    if not found then
      raise exception 'Task not found';
    end if;

    update project_tasks
       set title = coalesce(v_patch ->> 'title', title),
           description = case
             when v_patch ? 'description' then nullif(v_patch ->> 'description', '')
             else description
           end,
           status = coalesce(v_patch ->> 'status', status),
           assignee_user_id = case
             when v_patch ? 'assignee_user_id' then (v_patch ->> 'assignee_user_id')::uuid
             else assignee_user_id
           end
     where id = p_task_id and project_id = p_project_id;

    if not found then
      raise exception 'Task not found';
    end if;

    v_metadata := jsonb_build_object('task_id', p_task_id);
    if v_patch ? 'status' then
      v_metadata := jsonb_set(v_metadata, array['status'], to_jsonb(v_patch ->> 'status'));
    end if;
    if v_patch ? 'assignee_user_id' then
      v_metadata := jsonb_set(v_metadata, array['assignee_from'],
                              case when v_prev_assignee is null then 'null'::jsonb
                                   else to_jsonb(v_prev_assignee::text) end);
      v_metadata := jsonb_set(v_metadata, array['assignee_to'],
                              case when v_patch ->> 'assignee_user_id' is null then 'null'::jsonb
                                   else to_jsonb(v_patch ->> 'assignee_user_id') end);
    end if;
    v_task_id := p_task_id;

  else
    -- 4c. delete: guarded DELETE fails closed on a concurrently-deleted task.
    delete from project_tasks
     where id = p_task_id and project_id = p_project_id;

    if not found then
      raise exception 'Task not found';
    end if;

    v_metadata := jsonb_build_object('task_id', p_task_id);
    v_task_id := p_task_id;
  end if;

  -- 5. Actor-attributed audit entry (append-only, same transaction).
  insert into project_activity (project_id, actor_user_id, event_type, metadata)
  values (p_project_id, v_actor_user_id,
          case p_operation
            when 'create' then 'task_created'
            when 'update' then 'task_updated'
            else 'task_deleted'
          end,
          v_metadata);

  -- 6. Summary.
  return jsonb_build_object('task_id', v_task_id, 'operation', p_operation);
end;
$$;

-- Execute granted ONLY to service_role (Server Action) + authenticated
-- (direct admin ops; admin-only RLS still denies non-admin callers).
revoke execute on function public.mutate_project_task(uuid, text, uuid, jsonb, uuid) from anon, public;
grant execute on function public.mutate_project_task(uuid, text, uuid, jsonb, uuid) to service_role, authenticated;

-- Rollback (down):
--   revoke execute on function public.mutate_project_task(uuid, text, uuid, jsonb, uuid) from service_role, authenticated;
--   drop function if exists public.mutate_project_task(uuid, text, uuid, jsonb, uuid);