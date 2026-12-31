-- Migration: remember the Chatwoot contact linked to a customer (#387)
-- Set by the Chatwoot webhook (service role) the first time a customer's
-- WhatsApp conversation is matched to their order; read by the admin order
-- page to link to the conversation. Nullable, no backfill, no new grants:
-- customers keeps its existing table-level grants and RLS.

alter table public.customers
  add column if not exists chatwoot_contact_id bigint
    check (chatwoot_contact_id is null or chatwoot_contact_id > 0);

comment on column public.customers.chatwoot_contact_id is
  'Chatwoot contact id linked from the WhatsApp inbox; null until a conversation is matched.';

-- Rollback (down):
--   alter table public.customers drop column if exists chatwoot_contact_id;
