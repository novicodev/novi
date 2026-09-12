-- Issue #110: atomic manual-payment correction with optimistic concurrency.
-- Payments stay append-only at the business level: this function never deletes
-- a payment and always pairs the correction with an audit activity record.

alter table public.project_payments
  drop constraint if exists project_payments_manual_contract_check;
alter table public.project_payments
  add constraint project_payments_manual_contract_check check (
    source <> 'manual' or (
      receipt_asset_id is not null and created_by_user_id is not null
      and provider is null and external_id is null
    )
  );

create or replace function public.update_manual_project_payment(
  p_project_id uuid, p_payment_id uuid, p_expected_revision integer,
  p_amount numeric, p_payment_type text, p_method text, p_status text, p_paid_at timestamptz,
  p_reference text, p_notes text, p_correction_reason text, p_actor_user_id uuid,
  p_new_storage_path text default null, p_new_filename text default null, p_new_mime_type text default null, p_new_byte_size bigint default null
) returns table (payment_id uuid, revision integer, old_receipt_asset_id uuid, old_storage_path text)
language plpgsql security invoker set search_path = '' as $$
declare v_payment public.project_payments%rowtype; v_new_receipt uuid; v_old_path text; v_changed text[] := '{}'; v_extension text;
begin
  select * into v_payment from public.project_payments where id = p_payment_id and project_id = p_project_id for update;
  if not found then raise exception 'payment not found'; end if;
  if v_payment.source <> 'manual' then raise exception 'only manual payments can be corrected'; end if;
  if p_expected_revision is null or p_expected_revision <> v_payment.revision then raise exception 'payment changed concurrently; reload and retry'; end if;
  if p_correction_reason is null or char_length(btrim(p_correction_reason)) not between 10 and 500 then raise exception 'invalid correction reason'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> trunc(p_amount) or p_amount > 9999999999999 then raise exception 'invalid amount'; end if;
  if p_payment_type not in ('deposit','balance','full','addon','other') or p_method not in ('nequi','daviplata','bancolombia','cash','other') or p_status not in ('pending','confirmed','rejected','refunded') then raise exception 'invalid payment fields'; end if;
  if p_status in ('confirmed','refunded') and p_paid_at is null then raise exception 'paid_at is required'; end if;
  if coalesce(char_length(p_reference),0) > 160 or coalesce(char_length(p_notes),0) > 2000 then raise exception 'payment text too long'; end if;
  if (p_new_storage_path is null) <> (p_new_filename is null) or (p_new_storage_path is null) <> (p_new_mime_type is null) or (p_new_storage_path is null) <> (p_new_byte_size is null) then raise exception 'incomplete receipt replacement'; end if;
  if p_new_storage_path is not null then
    v_extension := case p_new_mime_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' when 'application/pdf' then 'pdf' else null end;
    if v_extension is null or p_new_byte_size < 1 or p_new_byte_size > 10485760 or p_new_filename ~ '[\\/]' or p_new_filename like '%..%' or char_length(p_new_filename) > 255 or p_new_storage_path !~ ('^' || p_project_id::text || '/payment-receipts/[0-9a-f-]+[.]' || v_extension || '$') then raise exception 'invalid receipt replacement'; end if;
    insert into public.project_assets(project_id,storage_path,filename,mime_type,byte_size,purpose) values(p_project_id,p_new_storage_path,p_new_filename,p_new_mime_type,p_new_byte_size,'payment_receipt') returning id into v_new_receipt;
    select storage_path into v_old_path from public.project_assets where id = v_payment.receipt_asset_id;
    v_changed := array_append(v_changed, 'receipt');
  end if;
  if v_payment.amount is distinct from p_amount then v_changed := array_append(v_changed,'amount'); end if;
  if v_payment.payment_type is distinct from p_payment_type then v_changed := array_append(v_changed,'payment_type'); end if;
  if v_payment.method is distinct from p_method then v_changed := array_append(v_changed,'method'); end if;
  if v_payment.status is distinct from p_status then v_changed := array_append(v_changed,'status'); end if;
  if v_payment.paid_at is distinct from p_paid_at then v_changed := array_append(v_changed,'paid_at'); end if;
  if v_payment.reference is distinct from nullif(p_reference,'') then v_changed := array_append(v_changed,'reference'); end if;
  if v_payment.notes is distinct from nullif(p_notes,'') then v_changed := array_append(v_changed,'notes'); end if;
  update public.project_payments set amount=p_amount,payment_type=p_payment_type,method=p_method,status=p_status,paid_at=p_paid_at,reference=nullif(p_reference,''),notes=nullif(p_notes,''),receipt_asset_id=coalesce(v_new_receipt,receipt_asset_id),revision=project_payments.revision+1 where id=v_payment.id returning project_payments.id,project_payments.revision into payment_id,revision;
  insert into public.project_activity(project_id,actor_user_id,actor_kind,event_type,metadata) values(p_project_id,p_actor_user_id,'admin','payment_updated',jsonb_build_object('payment_id',v_payment.id,'changed_fields',v_changed,'reason',btrim(p_correction_reason)));
  old_receipt_asset_id := case when v_new_receipt is null then null else v_payment.receipt_asset_id end; old_storage_path := case when v_new_receipt is null then null else v_old_path end; return next;
end; $$;

revoke all on function public.update_manual_project_payment(uuid,uuid,integer,numeric,text,text,text,timestamptz,text,text,text,uuid,text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.update_manual_project_payment(uuid,uuid,integer,numeric,text,text,text,timestamptz,text,text,text,uuid,text,text,text,bigint) to service_role;
grant select, insert, update, delete on public.project_assets to service_role;

-- Rollback (down): revoke execute on function public.update_manual_project_payment(uuid,uuid,integer,numeric,text,text,text,timestamptz,text,text,text,uuid,text,text,text,bigint) from service_role; drop function if exists public.update_manual_project_payment(uuid,uuid,integer,numeric,text,text,text,timestamptz,text,text,text,uuid,text,text,text,bigint);
