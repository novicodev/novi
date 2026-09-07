alter table public.project_assets
  add column purpose text,
  add column usage_consent_at timestamptz;

alter table public.project_assets
  add constraint project_assets_purpose_check
    check (purpose is null or purpose in ('invitation', 'reference')),
  add constraint project_assets_invitation_consent_check
    check (purpose <> 'invitation' or usage_consent_at is not null);

comment on column public.project_assets.purpose is
  'Explicit use: invitation assets may be used in the deliverable; reference assets are inspiration only. Null means legacy/unclassified.';
comment on column public.project_assets.usage_consent_at is
  'Timestamp of explicit client/admin authorization to use an invitation asset.';
