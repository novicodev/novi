-- Link new organizer access to Novi projects without changing legacy Astro accounts.
alter table public.organizer_accounts
  add column project_id uuid references public.projects(id) on delete set null;

create unique index organizer_accounts_project_id_unique
  on public.organizer_accounts(project_id)
  where project_id is not null;

comment on column public.organizer_accounts.project_id is
  'Optional Novi project owner; null is preserved for legacy Astro organizer accounts.';
