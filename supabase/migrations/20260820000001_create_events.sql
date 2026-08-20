-- Migration: create events table + RLS + invitation-assets bucket
-- SDD change: novi-mvp-invitaciones — PR1 Foundation

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists "pgcrypto";

-- ── Table: events ──────────────────────────────────────────────────────────
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
    check (char_length(slug) >= 3 and char_length(slug) <= 60),
  name text not null check (char_length(name) >= 1 and char_length(name) <= 100),
  type text not null default 'event' check (char_length(type) >= 1 and char_length(type) <= 50),
  template text not null default 'basic-event-v1'
    check (template in ('basic-event-v1')),
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  draft_config jsonb not null default '{}'::jsonb,
  published_config jsonb default null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz default null
);

-- Comments for documentation
comment on table public.events is 'Invitations — dual jsonb (draft_config / published_config) validated by Zod InvitationConfigSchema; template is registry key, NOT a FK.';
comment on column public.events.slug is 'URL slug, unique, regex ^[a-z0-9]+(?:-[a-z0-9]+)*$ 3-60 chars, blocklist enforced in app (admin, api, _next, favicon.ico, supabase, login, events)';
comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1';
comment on column public.events.status is 'draft | published — publish is atomic UPDATE SET published_config = draft_config';
comment on column public.events.draft_config is 'Editable state — validated by InvitationConfigSchema in Server Actions / editor';
comment on column public.events.published_config is 'Public state — only this is read by /[slug] (RSC); null until first publish';

-- Indices
create index if not exists idx_events_slug on public.events (slug);
create index if not exists idx_events_status on public.events (status);
create index if not exists idx_events_created_at on public.events (created_at desc);

-- Trigger: auto-update updated_at on row update
create or replace function public.handle_events_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.handle_events_updated_at();

-- ── RLS ────────────────────────────────────────────────────────────────────
alter table public.events enable row level security;

-- MVP permissive policy: admin is trusted, no Auth yet.
-- Documented to tighten to `auth.uid() = owner` when Auth is added.
-- Keep owner-only policy commented as preparation.

-- Allow all operations for anon + authenticated in MVP
drop policy if exists "events permissive all (MVP)" on public.events;
create policy "events permissive all (MVP)"
  on public.events
  for all
  using (true)
  with check (true);

-- Prepared owner-only policy (inactive — activate when `owner uuid` column is added):
-- create policy "events owner all"
--   on public.events
--   for all
--   using (auth.uid() = owner)
--   with check (auth.uid() = owner);
-- Public read of published only (for anon without bypass):
-- create policy "events public can read published only"
--   on public.events
--   for select
--   using (status = 'published');

-- ── Storage: bucket invitation-assets ──────────────────────────────────────
-- Bucket is public (invitations are shareable). Write is permissive in MVP,
-- same rationale as table RLS above.

insert into storage.buckets (id, name, public)
values ('invitation-assets', 'invitation-assets', true)
on conflict (id) do nothing;

-- Storage policies — allow public read; permissive write in MVP
-- Requires storage schema RLS enabled (Supabase default).

-- Public read: anyone can read objects in invitation-assets
drop policy if exists "invitation-assets public read" on storage.objects;
create policy "invitation-assets public read"
  on storage.objects for select
  using (bucket_id = 'invitation-assets');

-- Permissive write in MVP (trusted admin)
drop policy if exists "invitation-assets permissive insert (MVP)" on storage.objects;
create policy "invitation-assets permissive insert (MVP)"
  on storage.objects for insert
  with check (bucket_id = 'invitation-assets');

drop policy if exists "invitation-assets permissive update (MVP)" on storage.objects;
create policy "invitation-assets permissive update (MVP)"
  on storage.objects for update
  using (bucket_id = 'invitation-assets');

drop policy if exists "invitation-assets permissive delete (MVP)" on storage.objects;
create policy "invitation-assets permissive delete (MVP)"
  on storage.objects for delete
  using (bucket_id = 'invitation-assets');

-- Prepared owner-only Storage policy (activate when Auth is present):
-- create policy "invitation-assets owner write"
--   on storage.objects for insert
--   with check (bucket_id = 'invitation-assets' and auth.uid()::text = (storage.foldername(name))[1]);
