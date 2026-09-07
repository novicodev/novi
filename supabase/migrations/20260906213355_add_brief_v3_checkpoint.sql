-- Persist versioned private briefs without changing the legacy checkpoint RPC.
-- Existing projects remain readable as brief-v2; XV writes opt into brief-v3.
create function public.save_project_onboarding_checkpoint_v2(
  p_access_id uuid,
  p_expected_revision integer,
  p_current_step text,
  p_event_id uuid,
  p_event_state jsonb,
  p_brief_content jsonb,
  p_brief_definition_id text,
  p_brief_definition_version integer
) returns jsonb
language plpgsql security invoker set search_path = public
as $$
declare
  v_access public.project_onboarding_access%rowtype;
  v_brief_revision integer;
begin
  select * into v_access from public.project_onboarding_access where id = p_access_id for update;
  if not found or v_access.status <> 'active' then raise exception 'Onboarding access unavailable'; end if;
  if v_access.revision <> p_expected_revision then raise exception 'Revision conflict'; end if;
  if not exists (select 1 from public.events where id = p_event_id and project_id = v_access.project_id) then
    raise exception 'Event does not belong to onboarding project';
  end if;

  if p_event_state is not null then
    if jsonb_typeof(p_event_state) is distinct from 'object' then raise exception 'Invalid event state'; end if;
    update public.events set
      form_answers = p_event_state->'form_answers',
      celebrant = p_event_state->>'celebrant',
      date = nullif(p_event_state->>'date', '')::date,
      time = nullif(p_event_state->>'time', '')::time,
      location = p_event_state->>'location',
      invitation_config = p_event_state->'invitation_config',
      updated_at = now()
    where id = p_event_id;
  end if;

  if p_brief_content is not null then
    if jsonb_typeof(p_brief_content) is distinct from 'object' then raise exception 'Invalid brief'; end if;
    if (p_brief_definition_id, p_brief_definition_version) not in (('brief-v2', 2), ('brief-v3', 3)) then
      raise exception 'Unsupported brief definition';
    end if;
    select revision into v_brief_revision from public.project_briefs where project_id = v_access.project_id for update;
    insert into public.project_briefs(project_id, definition_id, definition_version, revision, title, summary, content)
    values (v_access.project_id, p_brief_definition_id, p_brief_definition_version, coalesce(v_brief_revision + 1, 0),
            p_brief_content->>'title', p_brief_content->>'summary', p_brief_content)
    on conflict (project_id) do update set
      definition_id = excluded.definition_id,
      definition_version = excluded.definition_version,
      revision = excluded.revision,
      title = excluded.title,
      summary = excluded.summary,
      content = excluded.content,
      updated_at = now();
  end if;

  update public.project_onboarding_access set
    revision = revision + 1,
    current_step = p_current_step,
    last_used_at = now(),
    updated_at = now()
  where id = p_access_id;

  return jsonb_build_object('revision', v_access.revision + 1);
end;
$$;

revoke execute on function public.save_project_onboarding_checkpoint_v2(uuid, integer, text, uuid, jsonb, jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.save_project_onboarding_checkpoint_v2(uuid, integer, text, uuid, jsonb, jsonb, text, integer) to service_role;

comment on function public.save_project_onboarding_checkpoint_v2(uuid, integer, text, uuid, jsonb, jsonb, text, integer)
  is 'Atomic private-onboarding checkpoint with an explicit, allow-listed brief definition.';
