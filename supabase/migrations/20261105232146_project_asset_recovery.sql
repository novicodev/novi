-- U02: a durable reference BEFORE Storage I/O, with monotonic deletion.
-- Service-only journal: never a new public/token API. Authorization stays in actions.
create table public.project_asset_operations (
  id uuid primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  metadata jsonb not null,
  fingerprint text,
  state text not null default 'pending' check (state in ('pending','ready','deleting','deleted')),
  created_at timestamptz not null default now(),
  check (metadata->>'purpose' in ('invitation','reference') or metadata->>'purpose' is null),
  check (metadata->>'storage_path' like project_id::text || '/assets/%'
    or metadata->>'storage_path' like 'projects/' || project_id::text || '/assets/%'),
  check (position('..' in (metadata->>'storage_path')) = 0)
);
create index project_asset_operations_project_state on public.project_asset_operations(project_id, state);
alter table public.project_asset_operations enable row level security;
revoke all on public.project_asset_operations from public, anon, authenticated;
grant select, insert, update on public.project_asset_operations to service_role;

create function public.reserve_project_asset_upload(p_id uuid, p_project_id uuid, p_metadata jsonb, p_fingerprint text, p_limit integer default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare op public.project_asset_operations; used integer;
begin
  -- Serialize reservations only, never pretend this locks remote Storage.
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text, 337));
  select * into op from public.project_asset_operations where id = p_id;
  if found then
    if op.project_id <> p_project_id or op.fingerprint is distinct from p_fingerprint then
      raise exception 'OPERATION_CONFLICT';
    end if;
    return to_jsonb(op);
  end if;
  if exists (select 1 from public.project_assets where id = p_id) then
    raise exception 'OPERATION_CONFLICT';
  end if;
  if p_limit is not null then
    select (select count(*) from public.project_assets where project_id = p_project_id
      and (purpose is null or purpose in ('invitation','reference')))
      + (select count(*) from public.project_asset_operations o where project_id = p_project_id
      and state in ('pending','deleting') and not exists (select 1 from public.project_assets a where a.id = o.id)) into used;
    if used >= p_limit then raise exception 'ASSET_LIMIT'; end if;
  end if;
  if (p_metadata->>'id')::uuid <> p_id or (p_metadata->>'project_id')::uuid <> p_project_id
    or p_metadata->>'purpose' not in ('invitation','reference') then raise exception 'INVALID_METADATA'; end if;
  insert into public.project_asset_operations(id, project_id, metadata, fingerprint)
    values (p_id, p_project_id, p_metadata, p_fingerprint) returning * into op;
  return to_jsonb(op);
end $$;

create function public.finalize_project_asset_upload(p_id uuid, p_project_id uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare op public.project_asset_operations; m public.project_assets;
begin
  select * into op from public.project_asset_operations where id = p_id and project_id = p_project_id for update;
  if not found then raise exception 'OPERATION_NOT_FOUND'; end if;
  if op.state <> 'pending' then return op.state; end if;
  m := jsonb_populate_record(null::public.project_assets, op.metadata);
  insert into public.project_assets(id, project_id, storage_path, filename, mime_type, byte_size, purpose,
    usage_consent_at, asset_intent, display_order, approved_alt, approved_caption, focal_point, crop_mode, audio_title, audio_artist)
    values (op.id, op.project_id, m.storage_path, m.filename, m.mime_type, m.byte_size, m.purpose,
    m.usage_consent_at, m.asset_intent, m.display_order, m.approved_alt, m.approved_caption, m.focal_point, m.crop_mode, m.audio_title, m.audio_artist);
  update public.project_asset_operations set state = 'ready' where id = op.id;
  return 'ready';
end $$;

create function public.begin_project_asset_delete(p_id uuid, p_project_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare op public.project_asset_operations; m public.project_assets;
begin
  -- Same project lock as reserve, including adoption of legacy assets.
  perform pg_advisory_xact_lock(hashtextextended(p_project_id::text, 337));
  select * into op from public.project_asset_operations where id = p_id and project_id = p_project_id for update;
  if not found then
    select * into m from public.project_assets where id = p_id and project_id = p_project_id
      and (purpose is null or purpose in ('invitation','reference')) for update;
    if not found then return null; end if;
    insert into public.project_asset_operations(id, project_id, metadata, state)
      values (m.id, m.project_id, to_jsonb(m), 'deleting') returning * into op;
  else
    -- Irreversible intent: a late upload can never finalize after this point.
    update public.project_asset_operations set state = 'deleting' where id = op.id returning * into op;
  end if;
  return to_jsonb(op);
end $$;

create function public.finish_project_asset_delete(p_id uuid, p_project_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare op public.project_asset_operations;
begin
  select * into op from public.project_asset_operations where id = p_id and project_id = p_project_id for update;
  if not found or op.state not in ('deleting','deleted') then raise exception 'INVALID_DELETE_STATE'; end if;
  delete from public.project_assets where id = p_id and project_id = p_project_id
    and (purpose is null or purpose in ('invitation','reference'));
  update public.project_asset_operations set state = 'deleted' where id = p_id;
  -- Keep the tombstone/path: lost replies and late uploads remain recoverable.
end $$;

revoke all on function public.reserve_project_asset_upload(uuid,uuid,jsonb,text,integer) from public,anon,authenticated;
revoke all on function public.finalize_project_asset_upload(uuid,uuid) from public,anon,authenticated;
revoke all on function public.begin_project_asset_delete(uuid,uuid) from public,anon,authenticated;
revoke all on function public.finish_project_asset_delete(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_project_asset_upload(uuid,uuid,jsonb,text,integer) to service_role;
grant execute on function public.finalize_project_asset_upload(uuid,uuid) to service_role;
grant execute on function public.begin_project_asset_delete(uuid,uuid) to service_role;
grant execute on function public.finish_project_asset_delete(uuid,uuid) to service_role;

-- Rollback: stop asset mutations, retain this journal and its tombstones; deploy
-- previous readers only. Do NOT drop the journal while pending/deleting rows or
-- in-flight uploads exist. No production application is authorized by this file.
