-- #106 remains idempotent through its RPC while preserving the direct-admin
-- ledger contract introduced in #104. Legacy/manual rows may omit both fields;
-- an operation identifier can never exist without its matching payload hash.
alter table public.project_payments
  drop constraint if exists project_payments_manual_operation_contract_check;

alter table public.project_payments
  add constraint project_payments_manual_operation_pair_check check (
    (manual_operation_id is null and manual_payload_hash is null)
    or (manual_operation_id is not null and manual_payload_hash ~ '^[0-9a-f]{64}$')
  );

-- Rollback (down):
--   alter table public.project_payments drop constraint if exists project_payments_manual_operation_pair_check;
