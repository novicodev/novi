-- Migration: get_guest_rsvp returns (guest_name, slug) — no events join, no
-- published filter
-- SDD change: novi-rsvp-lista-invitados — amendment (forward migration on top
-- of 20260825000002; the chain PRs #30-#33 are open and unmerged).
--
-- Why: guests are now keyed by `slug` (migration 20260825000003) and the RPC
-- is the shared novi<->Astro contract. Publication is the CALLER's decision:
-- novi's /[slug] page already gates `status='published'` per request, and an
-- Astro surface has its own publication rules. The RPC therefore returns the
-- guest's own `slug` and stops filtering on event status. A token resolves
-- regardless of event status — gating is the page's job, never the RPC's.

-- NOTE: CREATE OR REPLACE cannot change a function's return type, so the old
-- (guest_name, event_id, event_slug) signature is dropped first.
drop function if exists public.get_guest_rsvp(text);

create function public.get_guest_rsvp(p_token text)
returns table (guest_name text, slug text)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Cheap guard: reject malformed tokens before touching any row. Bounds stay
  -- consistent with the table CHECK (^[A-Za-z0-9_-]{24,64}$).
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' then
    return;
  end if;

  return query
    select g.name, g.slug
    from public.guests g
    where g.token = p_token;
end;
$$;

-- SECURITY DEFINER + `set search_path = public` (avoids search-path hijack,
-- same as 20260824000004). Anon is the ONLY caller: revoke PUBLIC + authenticated.
revoke execute on function public.get_guest_rsvp(text) from public, authenticated;
grant execute on function public.get_guest_rsvp(text) to anon;

-- Rollback (down):
--   drop function if exists public.get_guest_rsvp(text);
--   (re-create the 00002 join+published variant if rolling back the amendment)