-- Migration: decouple guests from the events FK — key by slug context instead
-- SDD change: novi-rsvp-lista-invitados — amendment (forward migration on top of
-- 20260825000001/00002; the chain PRs #30-#33 are open and unmerged).
--
-- Why: the external Astro project is the ACTIVE production surface and needs
-- the shared guest list WITHOUT creating novi events. The guests table must
-- therefore key by `slug` (the invitation-page context) instead of an
-- `events` FK: novi writes `event.slug`, Astro mints its own slug. Event
-- deletion no longer cascades — guest rows become orphans (acceptable for
-- MVP; documented in spec + ADR-0005).

-- ── 1. Add the slug column (nullable first, then backfill, then NOT NULL) ──
alter table public.guests add column slug text;

-- Backfill from the event's slug. The FK is still enforced at this point, so
-- every row has a live event to join against.
update public.guests g
  set slug = e.slug
  from public.events e
  where e.id = g.event_id;

-- Defensive fallback: a row with no resolvable event gets a deterministic
-- placeholder so NOT NULL cannot fail the migration (should never fire while
-- the FK exists, but keeps the migration safe on orphaned data).
update public.guests
  set slug = 'legacy-' || id::text
  where slug is null;

alter table public.guests alter column slug set not null;

-- ── 2. Drop the FK + the event_id column ──────────────────────────────────
-- Dropping the column auto-drops idx_guests_event_id (the index on it).
alter table public.guests drop constraint guests_event_id_fkey;
alter table public.guests drop column event_id;

-- ── 3. Index on slug (admin list + RPC identity resolve by slug context).
-- The UNIQUE token constraint's implicit index is untouched. ───────────────
create index if not exists idx_guests_slug on public.guests (slug);

-- Orphan behavior: deleting an event now leaves its guest rows in place
-- (there is no FK to cascade through). Acceptable for MVP — the RPC and the
-- admin surface both key by slug, so an orphaned guest simply resolves on
-- any page whose slug matches. Cleanup of orphans is a follow-up concern.

-- Rollback (down):
--   drop index if exists idx_guests_slug;
--   alter table public.guests add column event_id uuid;
--   update public.guests g set event_id = e.id from public.events e where e.slug = g.slug;
--   alter table public.guests alter column event_id set not null;
--   alter table public.guests add constraint guests_event_id_fkey foreign key (event_id) references public.events(id) on delete cascade;
--   alter table public.guests drop column slug;