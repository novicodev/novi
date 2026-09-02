# ADR-0007: Commercial Data Model (projects≠events, package/template independence, no customer auth, SECURITY INVOKER RPC, price snapshot)

**Status**: Accepted

**Date**: 2026-08-28

**Context**

Novi is moving from an admin-driven invitation tool to a self-serve sales machine: a customer picks a **package**, fills a **data form**, and a **production-ready project** is auto-generated. Sprint 1 ships the commercial skeleton without payments and without customer auth. Five decisions shape the schema permanently, so they need a record that outlives the change:

1. **`projects` ≠ `events`.** The existing `events` table is the invitation instance (config blobs + publication lifecycle). A project is the commercial/production unit a customer buys — status, slug, package, template. Coupling them (events-as-projects) would force publication columns onto commercial rows and vice versa. The proposal resolved this verbatim after exploration: hierarchy `customer → order → project → event → invitation config`.
2. **Package/template independence.** A package (tier, e.g. Premium) must not be hard-wired to a template (visual identity, e.g. editorial-calida-v1). Customers may switch templates within a package; templates may be reused across packages. Coupling them (Premium→Editorial) would force a new package per template combination.
3. **No customer auth in Sprint 1.** Customers are anonymous form submitters. Adding Supabase Auth (sessions, tokens, per-customer access) would block the sales machine behind account friction and expand the security surface before the funnel is validated. Sprint 3 adds auth/token access.
4. **`SECURITY INVOKER` RPC.** The transactional creation runs in one Postgres RPC. A `SECURITY DEFINER` RPC would elevate the caller to the function owner — an escalation path if the function is ever reachable from a lesser role. An invoker-scoped RPC holds no elevated grant; the privileged path is exclusively the server-side service-role client, and `execute` is revoked from anon/public.
5. **Orders carry a price snapshot.** `orders.total` freezes the price at purchase time; `packages.price` is the current list price. A later price change must never alter an existing order — checkout (Sprint 3) bills the snapshot, not the list price.

**Decision**

1. **New `projects` table; `events` stays the invitation instance.** `events` gains an owning FK `project_id → projects(id) ON DELETE CASCADE` plus structured celebration columns (`type`, `celebrant`, `date`, `time`, `location`) and an editable `invitation_config` blob (new flow); `published_config` remains the gated public snapshot for both flows. `draft_config` is retained for the legacy admin editor until a backfill change migrates it to `invitation_config` and drops it.

2. **Package/template independence via a junction.** `package_templates (package_id, template_id)` maps availability. `templates.definition_ref` stores the registry `TemplateId` as a TEXT key validated app-side against `src/templates/registry.ts` (`isValidTemplateId`) — deliberately NOT a FK, since the registry is app code, not a table. `projects.package_id`/`template_id` are intentionally denormalized to record the project's production decisions (an order stays Premium while the project switches template).

3. **No customer auth; anonymous form + private-first — superseded partially by ADR-0011 for intake flow.** `customers` holds identity columns only (name/email/phone). The public form at `/request` now creates only `service_requests` (never the hierarchy); hierarchy creation is via admin `qualified → converted` + `project_onboarding_access` token and private onboarding at `/start/:token` (see ADR-0011). All commercial tables remain invisible to anon (no table grant, admin-only RLS); the only anon-readable surface is the `published_invitations` view exposing `published_config` only. Customer auth/token access remains Sprint 3.

4. **`create_project_draft` is `SECURITY INVOKER`.** It runs with caller privileges; the only caller is the service-role server client (`bypassrls`), which is never exposed to the browser. `execute` is revoked from `anon`/`public` and granted to `service_role` (+`authenticated` for ops). Verified live: `pg_proc.prosecdef = f`.

5. **Orders freeze the commercial snapshot.** `orders.total numeric NOT NULL` (copied from `packages.price` at creation), `deposit_amount` nullable until checkout, `currency text NOT NULL DEFAULT 'COP'`, `order_status` CHECK (`draft` implemented; `deposit_paid` Sprint 3, `cancelled` later).

**Why (the non-obvious part)**

- **projects≠events is the anti-coupling that keeps both lifecycles simple.** `events` continues to serve the legacy admin editor untouched (`project_id NULL`), while new commercial rows link through the FK. The `published_invitations` view unions both slug spaces, so the public route keeps working during the transition — no forced migration of legacy invites.
- **`SECURITY INVOKER` + service-role-only is the minimum-privilege sweet spot.** The function itself owns no privilege; the privileged path is the secret-key client behind a Server Action that is never reachable from the browser. Even if the RPC signature leaked, anon has no `execute`. A definer function would be the single most attractive escalation target in the DB.
- **The price snapshot is what makes checkout safe later.** `packages.price` is mutable marketing data; `orders.total` is an accounting fact. Sprint 3's `deposit_paid` transition reads `orders.total`, never `packages.price` — so a promotion or price hike mid-production cannot rewrite an existing order.
- **`definition_ref` as app-side enum keeps one source of truth.** A FK to a registry table would force a table to mirror `src/templates/registry.ts` and drift. Validating against `templateRegistry` keys in the Server Action keeps the registry the single source; unknown keys fail before any insert.

**Consequences**

- Positive: the commercial funnel is fully decoupled from invitation production; legacy invites keep working; anon's attack surface is a read-only view of published snapshots.
- Positive: checkout (Sprint 3) can be built against `orders.total` without data migration.
- Negative: two slug spaces coexist (`projects.slug` primary, `events.slug` legacy) — the UNION ALL view must stay until legacy invites are migrated or retired.
- Negative: `events` now carries three blob columns (`draft_config`, `invitation_config`, `published_config`) during the transition; `draft_config` must be backfilled and dropped in a follow-up to avoid permanent duplication.
- Negative: no customer auth means customers cannot return to edit their draft (Sprint 3 adds auth/token access; the `secureDraftLink` returned at creation is the Sprint 1 access vehicle).

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| `events` as the project row (add commercial cols to events) | Fewer tables; quick demo path | Mixes publication lifecycle with commercial/status lifecycle; legacy invites would carry commercial noise; slug space ambiguity | Violates the production/commercial boundary |
| Package↔template hard-coupling (Premium→Editorial) | No junction; simpler selection UI | Every new template requires new package combos; customers cannot switch identity within a tier | Packages are tiers, templates are identities — orthogonal |
| Customer Supabase Auth in Sprint 1 | Real accounts; return-access | Account friction before funnel validation; expands auth/roles/multi-tenant scope; no payments to attach it to | Deferred to Sprint 3 (token access) |
| `SECURITY DEFINER` RPC (as initially drafted in tasks WU4-1) | Caller needs no grants | Function holds elevated privilege — prime escalation target if ever reachable; contradicts minimum privilege | Corrected to INVOKER during apply (commit `e299a53`); verify confirmed `prosecdef = f` |
| `orders.total` = live lookup of `packages.price` | No snapshot column; single price source | Price changes rewrite history; checkout could bill a different amount than agreed | Freeze the amount at purchase time |

**Related**

- ADR-0004: Private-First Intake Separated from Events (`service_requests` stays a lead, never reused as orders)
- ADR-0005: Shared Readonly Anon RPC Token Transport (private-first public surface pattern)
- ADR-0002: Data-Only Registry (`templates.definition_ref` targets registry `TemplateId` keys)
- Change: `sprint1-sales-machine` (specs `package-catalog`, `commercial-hierarchy`, `slug-collision` new; `event-management`, `public-invitation` modified)
- Implementation anchors: `supabase/migrations/20260828000002..00016` + `20260902154945_private_project_onboarding`, `src/lib/slug.ts`, `src/lib/actions/project-onboarding.ts` + `src/lib/actions/project-onboarding-admin.ts` (private onboarding) + `src/lib/actions/service-request-admin.ts` (`convert_service_request_to_project`), `src/app/start/[token]/page.tsx`, `src/app/[slug]/page.tsx` (legacy `createProjectDraft` now only for direct internal flow)