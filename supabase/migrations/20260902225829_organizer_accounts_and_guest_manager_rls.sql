-- Central organizer access for guest lists. A single Auth user administers a
-- single logical guest list, identified by slug. This intentionally has no
-- projects/events FK: externally deployed Astro invitations are first-class.

create table public.organizer_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  slug text not null unique check (char_length(slug) between 3 and 60 and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_organizer_accounts_updated_at
  before update on public.organizer_accounts
  for each row execute function public.set_updated_at();

alter table public.organizer_accounts enable row level security;
revoke all on public.organizer_accounts from anon, authenticated;

-- An organizer may read only its own grant. The guest RLS policies below use
-- this same row on every request, so revocation is effective before JWT expiry.
grant select on public.organizer_accounts to authenticated;
create policy "organizers read own account"
  on public.organizer_accounts for select to authenticated
  using (user_id = (select auth.uid()));

-- Novi administration is service-role only. Browser-authenticated users never
-- receive a broad internal-admin policy on guests.
drop policy if exists "guests authenticated admin all" on public.guests;

-- Reset broad historical grants, then give organizers exactly the operations
-- and editable columns their static Astro panel needs.
revoke all on public.guests from authenticated;
grant select, insert on public.guests to authenticated;
grant update (name, email, phone, cupos, treatment, status) on public.guests to authenticated;

create policy "organizers select own guests"
  on public.guests for select to authenticated
  using (
    exists (
      select 1 from public.organizer_accounts oa
      where oa.user_id = (select auth.uid())
        and oa.slug = guests.slug
        and oa.status = 'active'
    )
  );

create policy "organizers insert own guests"
  on public.guests for insert to authenticated
  with check (
    exists (
      select 1 from public.organizer_accounts oa
      where oa.user_id = (select auth.uid())
        and oa.slug = guests.slug
        and oa.status = 'active'
    )
  );

create policy "organizers update own guests"
  on public.guests for update to authenticated
  using (
    exists (
      select 1 from public.organizer_accounts oa
      where oa.user_id = (select auth.uid())
        and oa.slug = guests.slug
        and oa.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.organizer_accounts oa
      where oa.user_id = (select auth.uid())
        and oa.slug = guests.slug
        and oa.status = 'active'
    )
  );
