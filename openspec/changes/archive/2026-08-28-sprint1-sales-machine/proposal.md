# Proposal: Sprint 1 — Sales/Production Machine (package → form → project in `draft`)

## 1. Intent

Convert Novi from an admin-driven invitation tool into a self-serve sales machine: a customer picks a **package**, fills a **data form**, and a **production-ready project** is auto-generated (status `draft`) — no payments, no checkout, no customer auth in Sprint 1. This introduces the commercial hierarchy `customer → order → project → event` as first-class tables, decouples **package** (tier) from **template** (visual identity), and fixes slug collisions before the public flow ships.

## 2. Scope

### In Scope
- Package selection UI + catalog tables (`packages`, `templates`, `package_templates`).
- Public form that writes an `InvitationConfig` (reusing the editor/definitions surface).
- Staged transactional creation: `customer → order → project(draft) → event(draft)`.
- NEW `customers`, `packages`, `templates`, `package_templates`, `orders`, `projects` tables.
- EVOLVED `events` (add `project_id` FK + celebration columns).
- Slug fix: server-side auto-suffix generation + UNIQUE constraint.
- `project_status`/`order_status` enums (Sprint 1 only `draft` implemented).

### Out of Scope
- Payments / checkout / deposit collection (Sprint 3).
- Customer Supabase Auth / login / sessions / token-based private access.
- Publish workflow beyond `draft` (`ready→in_progress→review→approved→published` = Sprint 2/3).
- Status transitions past `draft` (except documenting their enum values).
- Reusing `service_requests` as orders (kept as lead per ADR-0004).

## 3. Approach / Data model

RESOLVED (verbatim): `projects` ≠ `events`; hierarchy `customer → order → project → event → invitation config`. `package`/`template` are INDEPENDENT (no Premium→Editorial coupling). NO customer auth in Sprint 1. Do NOT reuse `service_requests` as orders. Staged creation starts `project` as `draft`.

| Table | Key columns |
|---|---|
| `customers` | id, name, email, phone/whatsapp, timestamps |
| `packages` | id, name, slug, description, features jsonb, price numeric null, timestamps |
| `templates` | id, name, slug, description, **`definition_ref`** (registry key, e.g. `editorial-calida-v1`), timestamps |
| `package_templates` | package_id, template_id (available templates per package) |
| `orders` | id, customer_id FK, package_id FK, **total numeric not null** (price snapshot), **deposit_amount numeric**, **currency text default 'COP'**, status, timestamps |
| `projects` | id, customer_id FK, order_id FK, package_id FK, template_id FK, status, **slug UNIQUE**, timestamps |
| `events` (EVOLVED) | add project_id FK; **structured columns** `type`, `celebrant`, `date`, `time`, `location`; keep `invitation_config` (editable declarative blob = hero/parents/story/etc., supersedes today's `draft_config`) + `published_config` (private-first snapshot) |
| `guests` | unchanged; FK→events intact |
| `service_requests` | unchanged (lead) |

SLUG CORRECTION (must ship before commercial flow): current `lib/slug.ts` generates slug with NO collision suffix. Fix: server-side generation with auto-suffix (`salome-port`, `salome-port-2`, `salome-port-3`…) AND a UNIQUE constraint in DB — never trust a prior SELECT.

## 4. Relationships (explicit FKs + cardinality)

- `orders.customer_id → customers.id` (N:1) · `orders.package_id → packages.id` (N:1)
- `projects.customer_id → customers.id` (N:1) · `projects.order_id → orders.id` (N:1, **explicit FK, NOT inference**)
- `projects.package_id → packages.id` (N:1) · `projects.template_id → templates.id` (N:1)
- `events.project_id → projects.id` (N:1; one project owns its event)
- `package_templates.(package_id, template_id)` → `packages`/`templates` (M:N junction; a package exposes many templates, a template may belong to many packages)

## 5. States (enum via CHECK constraint)

- `project_status`: `draft` (Sprint 1 implemented), `ready`, `in_progress`, `review`, `approved`, `published` (Sprint 2/3 documented, NOT implemented now).
- `order_status`: `draft` (Sprint 1 implemented), `deposit_paid` (Sprint 3), `cancelled`.

## 6. Flow

1. **Package selection** (public surface, reuses `RequestForm`/landing pattern): customer chooses a `package`; available `templates` come from `package_templates`.
2. **Form** (RHF+zod, reuses `definitions.ts`/`fieldValues.ts` `updateSection`/`updateRootValue` semantics) writes an `InvitationConfig` blob.
3. **Submit** → ONE staged transactional Server Action: create `customer` → create `order` (status `draft`) → create `project` (status `draft`, slug auto-suffixed+UNIQUE) → create `event` (status `draft`, celebration columns + `invitation_config` = the form blob). Private-first safeguards reused from `submitServiceRequest` (idempotency hash, rate-limit, honeypot).
4. **Public URL** `/[slug]` now resolves `projects.slug` (unique), joins `events.published_config` (private-first: only `status='published'` renders; in Sprint 1 project stays `draft` → not yet public).

## 7. Reusable existing parts

- **Renderer Factory + compose + themeVars** (`src/invitations/renderer/InvitationRenderer.tsx`, `templates/*/compose.tsx`, `themeVars.ts`) — renders any project with zero new render logic.
- **Editor machinery** (`src/lib/editor/controls.ts`, `definitions.ts`, `fieldValues.ts`, `src/stores/editorStore.ts`) — the public form writes `draft_config` via the same definitions surface.
- **`InvitationConfig` + `InvitationConfigSchema` + migrator** (`src/lib/validation/invitation.ts`, `lib/validation/migrations/invitationConfig.ts`) — canonical config blob.
- **Slug utils** (`src/lib/slug.ts`) — extend with suffix; `isBlockedSlug`/`validateSlug` reused.
- **Storage upload** (`src/lib/storage/upload.ts`, `paths.ts`) + `invitation-assets` bucket — customer asset uploads (tighten RLS before customer writes).
- **Intake pattern** (`src/lib/actions/service-requests.ts` — idempotency/rate-limit/honeypot/`submitServiceRequest`) — private-first template for the order form.
- **RHF+zod** (`src/lib/validation/event.ts`, `service-request.ts`) — package selection + customer form.
- **`template.definition_ref`** maps to existing `src/templates/registry.ts` key (`TemplateId`); renderer picks adapter set generically — no template-id literals.
- **Latent**: `InviteBlock.tsx`, `DetailsCards.tsx` (confirmation/project-summary UI); `select` control machinery (unused).

## 8. Gaps closed (resolved decision → fix)

1. `projects`≠`events` → new `projects` table; `events` keeps only invitation instance + celebration columns. 2. Package/template independence → `package_templates` junction + `templates.definition_ref`. 3. No auth → no `customers` auth columns; anon form + private-first. 4. `service_requests`≠orders → distinct `orders` flow. 5. Staged `draft` → project starts `draft`, usable before payments.

## 9. Migration outline (DDL lives in design.md)

- `create_customers.sql` — table + timestamps.
- `create_packages.sql` — table + `features jsonb`, `price numeric`.
- `create_templates.sql` — table + `definition_ref text` (validated against registry keys in app).
- `create_package_templates.sql` — junction PK `(package_id,template_id)`.
- `create_orders.sql` — table + `customer_id`/`package_id` FKs + `order_status` CHECK.
- `create_projects.sql` — table + FKs + `project_status` CHECK + **UNIQUE slug index**.
- `alter_events_add_project.sql` — add `project_id` FK (+ index), `type`, `celebrant`, `date`, `time`, `location`; reconcile `draft_config`→`invitation_config` naming.
- `rls_commercial.sql` — RLS for new tables (private-first; admin-only writes, anon no read of draft).

## 10. Risks / open questions

| Risk | Likelihood | Mitigation |
|---|---|---|
| Public `/[slug]` routing change (events.slug → projects.slug) breaks existing published invites | Med | Dual-resolve during transition; keep `events.slug` for legacy, new projects use `projects.slug` |
| `definition_ref` enumerates templates via app CHECK, not FK to registry | Med | Validate against `templateRegistry` keys in Server Action; document allowed set |
| `events.invitation_config` vs existing `draft_config` mechanism overlap | Med | Treat `invitation_config` as the editable blob; backfill `draft_config`→`invitation_config` once |

**Open**: how `definition_ref` is enumerated/validated; whether `events.invitation_config` supersedes `draft_config`; legacy slug dual-resolution strategy.

---

## Capabilities (contract for sdd-spec)

### New Capabilities
- `package-catalog`: package + template catalog with independent selection and `package_templates` availability mapping (`packages`, `templates`, `package_templates`).
- `commercial-hierarchy`: `customer → order → project → event` creation in `draft` via staged transactional Server Action (`customers`, `orders`, `projects`, `events` evolved) + `project_status`/`order_status` enums (Sprint 1 = `draft`).
- `slug-collision`: deterministic slug generation with auto-suffix + DB UNIQUE constraint (supersedes current no-suffix `generateSlug` for project slugs).

### Modified Capabilities
- `public-invitation`: `/[slug]` now resolves `projects.slug` (unique) and reads linked `events.published_config`; private-first unchanged.
- `event-management`: `events` evolved — add `project_id` FK + celebration columns (`type`, `celebrant`, `date`, `time`, `location`); keeps `invitation_config`/`published_config`.

## Affected Areas

| Area | Impact | Description |
|---|---|---|
| `src/lib/slug.ts` | Modified | Add auto-suffix + unique-aware generation |
| `src/app/[slug]/page.tsx` | Modified | Resolve `projects.slug`, join `events.published_config` |
| `src/lib/actions/events.ts` | Modified/Extended | New `createProjectDraft` flow; `createEvent` retained for admin |
| `src/app/request/page.tsx`, `RequestForm.tsx` | Latent | Public form candidate (package + customer data) |
| `src/templates/registry.ts` | Referenced | `templates.definition_ref` → `TemplateId` keys |
| `supabase/migrations/*` | New | 8 migrations (§9) |
| `src/invitations/renderer/InvitationRenderer.tsx` | Reuse | Unchanged |

## Rollback Plan

All Sprint 1 migrations are **additive** (new tables, additive `events` columns with defaults, new UNIQUE index on `projects.slug` only). Rollback = apply inverse `DROP` migrations in reverse order; no existing `events`/`guests`/`service_requests` data is destroyed. Keep `events.draft_config` column until backfill verified, then drop in a later change. Slug routing change is isolated to `src/app/[slug]/page.tsx` (git-revertable).

## Documentation Impact

### Architecture Docs
- [ ] Update: `openspec/specs/event-management/spec.md`, `openspec/specs/public-invitation/spec.md` (delta specs)
  - Reflect `projects` ownership of `events` + new routing.

### ADR
- [ ] Create ADR: `ADR-0007 — Commercial data model (projects≠events, package/template independence, no customer auth in Sprint 1)`
  - Justification: irreversible schema + long-term convention; answers "why projects≠events" and "why no auth yet".

### Feature Documentation
- [ ] Update: `openspec/specs/package-catalog/README.md`, `openspec/specs/commercial-hierarchy/README.md` (new)
  - Package selection + order/project creation flows.

### Other Documentation
- [ ] None beyond above.

## Dependencies
- Existing `src/templates/registry.ts` (`TemplateId`) — target of `templates.definition_ref`.
- `invitation-assets` bucket (public) — customer uploads; RLS tighten deferred to owner model.

## Success Criteria
- [ ] Migrations create all 6 new tables + evolve `events`; `projects.slug` UNIQUE enforced (insert-collision test passes).
- [ ] Package selection limits templates to `package_templates` rows; `template.definition_ref` validates against registry.
- [ ] Staged Server Action creates `customer+order+project(draft)+event(draft)` atomically; project `status='draft'`.
- [ ] `/[slug]` resolves `projects.slug`; private-first (draft not served) preserved.
- [ ] No customer-auth code introduced; `service_requests` untouched.
