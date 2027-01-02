-- Which version of the sales terms the client accepted before going to pay.
-- Set by the server right after start_payment_attempt; an attempt without it
-- never reaches the payment page. Earlier attempts stay null. created_at is the
-- moment of acceptance.
alter table public.project_payment_attempts add column terms_version text
  constraint project_payment_attempts_terms_version_check check (char_length(terms_version) between 1 and 40);
notify pgrst, 'reload schema';

-- Rollback (loses the record of acceptances; export it first):
--   alter table public.project_payment_attempts drop column terms_version;
