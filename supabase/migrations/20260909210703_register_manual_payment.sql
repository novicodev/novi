-- Issue #106: private manual-payment receipts, atomic registration and retry safety.
-- Storage is uploaded by the server action; this function atomically commits
-- its metadata, payment and append-only activity row after that upload exists.

alter table public.project_payments
  add column manual_operation_id uuid,
  add column manual_payload_hash text;

alter table public.project_payments
  add constraint project_payments_manual_operation_contract_check check (
    source <> 'manual' or (
      manual_operation_id is not null
      and manual_payload_hash ~ '^[0-9a-f]{64}$'
    )
  ) not valid;

create unique index project_payments_manual_operation_unique
  on public.project_payments (manual_operation_id)
  where manual_operation_id is not null;

create or replace function public.register_manual_project_payment(
  p_project_id uuid,
  p_operation_id uuid,
  p_payload_hash text,
  p_storage_path text,
  p_filename text,
  p_mime_type text,
  p_byte_size bigint,
  p_amount numeric,
  p_payment_type text,
  p_method text,
  p_paid_at timestamptz,
  p_reference text,
  p_notes text,
  p_actor_user_id uuid
) returns table (payment_id uuid, receipt_asset_id uuid, was_existing boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_existing public.project_payments%rowtype;
  v_receipt_id uuid;
  v_extension text;
  v_payment_id uuid;
begin
  select * into v_existing
  from public.project_payments
  where manual_operation_id = p_operation_id;

  if found then
    if v_existing.project_id = p_project_id and v_existing.manual_payload_hash = p_payload_hash then
      return query select v_existing.id, v_existing.receipt_asset_id, true;
      return;
    end if;
    raise exception 'idempotency conflict';
  end if;

  if p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid payload hash'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> trunc(p_amount) or p_amount > 9999999999999 then raise exception 'invalid amount'; end if;
  if p_payment_type not in ('deposit', 'balance', 'full', 'addon', 'other') then raise exception 'invalid payment type'; end if;
  if p_method not in ('nequi', 'daviplata', 'bancolombia', 'cash', 'other') then raise exception 'invalid payment method'; end if;
  if p_paid_at is null then raise exception 'paid_at is required'; end if;
  if p_filename is null or char_length(p_filename) = 0 or char_length(p_filename) > 255 or p_filename ~ '[\\/]' or p_filename like '%..%' then raise exception 'invalid filename'; end if;
  if p_byte_size is null or p_byte_size < 1 or p_byte_size > 10485760 then raise exception 'invalid receipt size'; end if;
  if coalesce(char_length(p_reference), 0) > 160 or coalesce(char_length(p_notes), 0) > 2000 then raise exception 'payment text too long'; end if;

  v_extension := case p_mime_type
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    when 'image/webp' then 'webp'
    when 'application/pdf' then 'pdf'
    else null
  end;
  if v_extension is null then raise exception 'invalid receipt mime type'; end if;
  if p_storage_path <> p_project_id::text || '/payment-receipts/' || p_operation_id::text || '.' || v_extension then
    raise exception 'invalid receipt storage path';
  end if;
  if not exists (select 1 from public.projects where id = p_project_id) then raise exception 'project not found'; end if;
  -- The created_by_user_id foreign key below proves the actor exists. Avoid a
  -- direct auth.users lookup so SECURITY INVOKER remains least-privilege.

  insert into public.project_assets (project_id, storage_path, filename, mime_type, byte_size, purpose)
  values (p_project_id, p_storage_path, p_filename, p_mime_type, p_byte_size, 'payment_receipt')
  returning id into v_receipt_id;

  insert into public.project_payments (
    project_id, amount, payment_type, method, status, paid_at, reference, notes,
    receipt_asset_id, source, created_by_user_id, manual_operation_id, manual_payload_hash
  ) values (
    p_project_id, p_amount, p_payment_type, p_method, 'confirmed', p_paid_at, nullif(p_reference, ''), nullif(p_notes, ''),
    v_receipt_id, 'manual', p_actor_user_id, p_operation_id, p_payload_hash
  ) returning id into v_payment_id;

  insert into public.project_activity (project_id, actor_user_id, event_type, metadata)
  values (
    p_project_id, p_actor_user_id, 'payment_registered',
    jsonb_build_object('payment_id', v_payment_id, 'amount', p_amount, 'payment_type', p_payment_type, 'method', p_method, 'operation_id', p_operation_id)
  );

  return query select v_payment_id, v_receipt_id, false;
exception when unique_violation then
  select * into v_existing
  from public.project_payments
  where manual_operation_id = p_operation_id;
  if found then
    if v_existing.project_id = p_project_id and v_existing.manual_payload_hash = p_payload_hash then
      return query select v_existing.id, v_existing.receipt_asset_id, true;
      return;
    end if;
    raise exception 'idempotency conflict';
  end if;
  raise;
end;
$$;

revoke all on function public.register_manual_project_payment(uuid, uuid, text, text, text, text, bigint, numeric, text, text, timestamptz, text, text, uuid) from public, anon, authenticated;
grant execute on function public.register_manual_project_payment(uuid, uuid, text, text, text, text, bigint, numeric, text, text, timestamptz, text, text, uuid) to service_role;

-- The RPC is SECURITY INVOKER and service_role-only. Explicit table grants
-- keep direct browser access closed while permitting the trusted action path.
grant select, insert on public.project_assets to service_role;
grant select, insert on public.project_payments to service_role;
grant insert on public.project_activity to service_role;

comment on function public.register_manual_project_payment is
  'Atomically stores a private receipt metadata row, confirmed manual payment and audit activity. Service-role-only; idempotent by manual operation UUID plus payload hash.';

-- Rollback (down):
--   revoke execute on function public.register_manual_project_payment(uuid, uuid, text, text, text, text, bigint, numeric, text, text, timestamptz, text, text, uuid) from service_role;
--   drop function if exists public.register_manual_project_payment(uuid, uuid, text, text, text, text, bigint, numeric, text, text, timestamptz, text, text, uuid);
--   drop index if exists public.project_payments_manual_operation_unique;
--   alter table public.project_payments drop constraint if exists project_payments_manual_operation_contract_check;
--   alter table public.project_payments drop column if exists manual_payload_hash, drop column if exists manual_operation_id;
