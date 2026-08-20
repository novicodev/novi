# Novi — Digital Invitations Platform

> MVP: Create → Edit → Publish (`draft` → `published`) → View `/{slug}` as RSC. Validates dual-jsonb model and shared renderer.

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) + TypeScript 5 |
| Styling | Tailwind CSS 4 + shadcn/ui |
| State | Zustand (editor) · React Hook Form + Zod (forms/validation) |
| Backend | Supabase (PostgreSQL + Storage + Auth via `@supabase/ssr`) |
| Runtime | Node 26 / pnpm |

## Architecture Overview

```
Supabase (events table) → Event row (Zod-validated jsonb) → InvitationRenderer (RSC) → UI
                                      ↕
                          Zustand store (editor) → draft_config → preview → save
```

### Core Decisions (see ADRs)

- **Dual jsonb** (`draft_config` / `published_config`) — atomic publish via `UPDATE SET published_config = draft_config`. Evolution without migrations. See `docs/adr/0001-jsonb-dual-rsc-zustand.md`.
- **RSC wrapper + Client islands** — `InvitationRenderer` is a Server Component; interactive sections (`Countdown`, `RSVPForm`, `GalleryLightbox`) are `"use client"` islands. Public page is RSC for TTFB/SEO; editor reuses the same renderer.
- **Zustand single store** — explicit Save (no autosave in MVP). `isDirty` + `beforeunload` guard.

### Data Model (MVP)

```sql
events(
  id uuid PK,
  slug text UNIQUE,                    -- ^[a-z0-9]+(-[a-z0-9]+)*$ 3-60, blocklist validated
  name text,
  type text,
  template_id text,                    -- 'basic-event-v1' (typed registry)
  status text,                         -- 'draft' | 'published'
  draft_config jsonb NOT NULL DEFAULT '{}',
  published_config jsonb,
  created_at timestamptz,
  updated_at timestamptz,
  published_at timestamptz
)
```

- `slug` has `UNIQUE` index + blocklist (`admin`, `api`, `_next`, `favicon.ico`, `supabase`).
- `basic-event-v1` sections: `Hero`, `Countdown`, `EventInfo`, `Gallery`, `Location`, `RSVP`, `Footer`.
- Storage bucket `invitation-assets` (public read): `events/{eventId}/gallery/{uuid}.{ext}`, `events/{eventId}/hero/{uuid}.{ext}`. Limits: 12 images, 5 MB each.

### Routing

```
app/
  (admin)/admin/events/[id]/edit/page.tsx   # Editor — Client Component, Zustand
  [slug]/page.tsx                            # Public — RSC, only published_config, 404 + generateMetadata
  layout.tsx + globals.css                   # Tailwind 4 theme per invitation
```

- `lib/slug.ts` — generation, validation, and blocklist.
- `lib/storage/paths.ts` — single source for Storage prefixes.
- `lib/validation/*` — shared Zod schemas (client + server). Single source of truth; inferred `InvitationConfig` type.
- `templates/registry.ts` — typed `Record<TemplateId, TemplateDefinition>`; extensible without DB changes.
- `components/invitations/InvitationRenderer.tsx` — shared wrapper, no queries (receives data).

## Getting Started

### Prerequisites

- Node 26+, pnpm 11+
- Supabase project (local via CLI or hosted)

### Setup

```bash
# 1. Install
pnpm install

# 2. Environment — copy and fill
cp .env.example .env.local
# Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
# Optional: SUPABASE_SERVICE_ROLE_KEY (migrations)

# 3. Supabase (when linked)
pnpm supabase:gen-types  # or: supabase gen types typescript --linked > lib/supabase/types.ts
# Migrations live in supabase/migrations/*

# 4. Dev
pnpm dev          # http://localhost:3000
pnpm build        # verify no Zod drift
```

See `.env.example` for all variables and `next.config.ts` for `remotePatterns` (Supabase Storage).

## Documentation

- `openspec/specs/*` — source-of-truth specs (generated in `sdd-spec`; `event-management`, `invitation-template`, `invitation-editor`, `public-invitation`).
- `docs/adr/0001-jsonb-dual-rsc-zustand.md` — architecture decision for dual-jsonb + RSC + Zustand.
- `features/invitations/README.md` — domain documentation (actions, types, stores, flows).
- `supabase/migrations/*` — schema, RLS, bucket policies (created in PR1).

## Roadmap (Chained PRs — 400 lines, ask-always)

1. **PR1** — Scaffolding + DB (Next.js app, Supabase table/RLS/bucket, seed `basic-event-v1`)
2. **PR2** — Renderer + Public page (registry, `InvitationRenderer` RSC, `/[slug]`)
3. **PR3** — Editor (Zustand, RHF panels, preview, Save)
4. **PR4** — Publish + Storage (Zod publish validation, atomic `draft→published`, gallery upload)

Out of scope for MVP: custom domains, Canva integration, multi-template, auth/roles, music, analytics, payments.

## Contributing

- Specs: `openspec/changes/{change}/specs/{domain}/spec.md` (Given/When/Then, RFC 2119).
- Design: `openspec/changes/{change}/design.md` (sequence diagrams for create/edit/publish flows).
- Tasks: `openspec/changes/{change}/tasks.md` (hierarchical, one-session sized).

Build must stay green: `pnpm build` validates Zod ↔ jsonb contract.
